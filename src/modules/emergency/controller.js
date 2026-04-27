const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { query } = require('../../config/db');
const { broadcastSOS, findNearbyHospitals } = require('./broadcastEngine');
const { getRedis } = require('../../config/redis');

let wsClients = new Map();
function setWsClients(clients) { wsClients = clients; }

// POST /api/emergency/sos
async function triggerSOS(req, res) {
  const schema = Joi.object({
    latitude: Joi.number().required(),
    longitude: Joi.number().required(),
    emergency_type: Joi.string()
      .valid('cardiac', 'accident', 'stroke', 'respiratory', 'maternity', 'other')
      .default('other'),
    description: Joi.string().max(500),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const sosId = uuidv4();

  await query(
    `INSERT INTO sos_events (id, user_id, latitude, longitude, emergency_type, description, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'active', NOW())`,
    [sosId, req.user.id, value.latitude, value.longitude, value.emergency_type, value.description]
  );

  const { ambulances, hospitals, notified } = await broadcastSOS(
    sosId, req.user.id, value.latitude, value.longitude, value.emergency_type, wsClients
  );

  res.status(201).json({
    message: 'SOS triggered successfully',
    sosId,
    nearbyAmbulances: ambulances.slice(0, 3),
    nearbyHospitals: hospitals.slice(0, 3),
    ambulancesNotified: notified,
  });
}

// GET /api/emergency/sos/:id
async function getSOSStatus(req, res) {
  const result = await query(
    `SELECT s.*, u.name as patient_name, u.phone as patient_phone, u.blood_group
     FROM sos_events s
     JOIN users u ON s.user_id = u.id
     WHERE s.id = $1`,
    [req.params.id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'SOS not found' });

  const sos = result.rows[0];
  if (sos.user_id !== req.user.id && !['hospital_admin', 'ambulance', 'doctor'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  res.json({ sos });
}

// PUT /api/emergency/sos/:id/resolve
async function resolvesSOS(req, res) {
  const { resolution_notes } = req.body;
  const result = await query(
    `UPDATE sos_events SET status = 'resolved', resolution_notes = $1, resolved_at = NOW()
     WHERE id = $2 AND user_id = $3 RETURNING *`,
    [resolution_notes, req.params.id, req.user.id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'SOS not found or unauthorized' });
  res.json({ message: 'SOS resolved', sos: result.rows[0] });
}

// GET /api/emergency/sos/history
async function getSOSHistory(req, res) {
  const result = await query(
    `SELECT * FROM sos_events WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [req.user.id]
  );
  res.json({ history: result.rows });
}

// GET /api/emergency/hospitals/nearby
async function getNearbyHospitals(req, res) {
  const { lat, lon, type } = req.query;
  if (!lat || !lon) return res.status(400).json({ error: 'lat and lon are required' });

  const hospitals = await findNearbyHospitals(parseFloat(lat), parseFloat(lon), type, 20);
  res.json({ hospitals });
}

// PUT /api/emergency/ambulance/location
async function updateAmbulanceLocation(req, res) {
  const { latitude, longitude } = req.body;
  if (!latitude || !longitude) return res.status(400).json({ error: 'Location required' });

  const amb = await query('SELECT id FROM ambulances WHERE user_id = $1', [req.user.id]);
  if (!amb.rows.length) return res.status(404).json({ error: 'Ambulance not found' });

  await query(
    `INSERT INTO ambulance_locations (ambulance_id, latitude, longitude, last_updated)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (ambulance_id) DO UPDATE SET latitude=$2, longitude=$3, last_updated=NOW()`,
    [amb.rows[0].id, latitude, longitude]
  );

  // Broadcast location update via WS
  const redis = getRedis();
  await redis.publish('ambulance:location', JSON.stringify({
    ambulanceId: amb.rows[0].id, latitude, longitude, timestamp: new Date()
  }));

  res.json({ message: 'Location updated' });
}

module.exports = { triggerSOS, getSOSStatus, resolvesSOS, getSOSHistory, getNearbyHospitals, updateAmbulanceLocation, setWsClients };