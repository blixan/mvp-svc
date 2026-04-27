const { query } = require('../../config/db');
const { getRedis } = require('../../config/redis');

// Haversine formula — distance between two coordinates in km
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Find nearby available ambulances within radiusKm
async function findNearbyAmbulances(lat, lon, radiusKm = 10) {
  const result = await query(
    `SELECT a.id, a.driver_name, a.vehicle_number, a.phone,
            al.latitude, al.longitude, al.last_updated
     FROM ambulances a
     JOIN ambulance_locations al ON a.id = al.ambulance_id
     WHERE a.status = 'available'`,
    []
  );

  return result.rows
    .map((amb) => ({
      ...amb,
      distance: haversineDistance(lat, lon, parseFloat(amb.latitude), parseFloat(amb.longitude)),
    }))
    .filter((amb) => amb.distance <= radiusKm)
    .sort((a, b) => a.distance - b.distance);
}

// Find nearby hospitals with available beds
async function findNearbyHospitals(lat, lon, emergencyType, radiusKm = 20) {
  const result = await query(
    `SELECT h.id, h.name, h.address, h.phone, h.specialities,
            h.emergency_beds_available, hl.latitude, hl.longitude
     FROM hospitals h
     JOIN hospital_locations hl ON h.id = hl.hospital_id
     WHERE h.is_active = true AND h.emergency_beds_available > 0`,
    []
  );

  return result.rows
    .map((hosp) => ({
      ...hosp,
      distance: haversineDistance(lat, lon, parseFloat(hosp.latitude), parseFloat(hosp.longitude)),
    }))
    .filter((hosp) => hosp.distance <= radiusKm)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);
}

// Broadcast SOS to nearby ambulances via WebSocket
async function broadcastSOS(sosId, patientId, lat, lon, emergencyType, wsClients) {
  const ambulances = await findNearbyAmbulances(lat, lon, 10);
  const hospitals = await findNearbyHospitals(lat, lon, emergencyType, 20);

  const redis = getRedis();
  await redis.setEx(`sos:${sosId}:ambulances`, 3600, JSON.stringify(ambulances.map(a => a.id)));
  await redis.setEx(`sos:${sosId}:hospitals`, 3600, JSON.stringify(hospitals.map(h => h.id)));

  const payload = JSON.stringify({
    type: 'SOS_ALERT',
    sosId,
    patientId,
    location: { lat, lon },
    emergencyType,
    hospitals: hospitals.slice(0, 3),
    timestamp: new Date().toISOString(),
  });

  let notified = 0;
  for (const amb of ambulances) {
    const client = wsClients.get(`ambulance:${amb.id}`);
    if (client && client.readyState === 1) {
      client.send(payload);
      notified++;
    }
  }

  return { ambulances, hospitals, notified };
}

module.exports = { findNearbyAmbulances, findNearbyHospitals, broadcastSOS, haversineDistance };