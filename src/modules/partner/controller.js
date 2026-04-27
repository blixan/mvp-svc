const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { query } = require('../../config/db');
const { uploadToAzure, deleteFromAzure } = require('../../middleware/upload');

// POST /api/partner/hospital/register
async function registerHospital(req, res) {
  const schema = Joi.object({
    name: Joi.string().min(2).max(200).required(),
    phone: Joi.string().required(),
    email: Joi.string().email().required(),
    address: Joi.object({
      street: Joi.string().required(),
      city: Joi.string().required(),
      state: Joi.string().required(),
      pincode: Joi.string().required(),
    }).required(),
    latitude: Joi.number().required(),
    longitude: Joi.number().required(),
    specialities: Joi.array().items(Joi.string()).required(),
    total_beds: Joi.number().integer().min(1).required(),
    emergency_beds_available: Joi.number().integer().min(0).required(),
    registration_number: Joi.string().required(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const hospitalId = uuidv4();

  await query(
    `INSERT INTO hospitals (id, name, phone, email, address, specialities, total_beds,
      emergency_beds_available, registration_number, admin_user_id, is_active, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,false,NOW())`,
    [
      hospitalId, value.name, value.phone, value.email,
      JSON.stringify(value.address), JSON.stringify(value.specialities),
      value.total_beds, value.emergency_beds_available,
      value.registration_number, req.user.id
    ]
  );

  await query(
    `INSERT INTO hospital_locations (hospital_id, latitude, longitude)
     VALUES ($1, $2, $3)`,
    [hospitalId, value.latitude, value.longitude]
  );

  res.status(201).json({ message: 'Hospital registered. Pending approval.', hospitalId });
}

// GET /api/partner/hospital/profile
async function getHospitalProfile(req, res) {
  const result = await query(
    `SELECT h.*, hl.latitude, hl.longitude
     FROM hospitals h
     JOIN hospital_locations hl ON h.id = hl.hospital_id
     WHERE h.admin_user_id = $1`,
    [req.user.id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Hospital not found' });
  res.json({ hospital: result.rows[0] });
}

// PUT /api/partner/hospital/beds
async function updateBedCount(req, res) {
  const { emergency_beds_available, total_beds } = req.body;
  if (emergency_beds_available === undefined) {
    return res.status(400).json({ error: 'emergency_beds_available is required' });
  }

  const result = await query(
    `UPDATE hospitals SET emergency_beds_available = $1,
      ${total_beds !== undefined ? 'total_beds = $3,' : ''}
      updated_at = NOW()
     WHERE admin_user_id = $2 RETURNING id, name, emergency_beds_available`,
    total_beds !== undefined
      ? [emergency_beds_available, req.user.id, total_beds]
      : [emergency_beds_available, req.user.id]
  );

  if (!result.rows.length) return res.status(404).json({ error: 'Hospital not found' });
  res.json({ message: 'Bed count updated', hospital: result.rows[0] });
}

// POST /api/partner/ambulance/register
async function registerAmbulance(req, res) {
  const schema = Joi.object({
    driver_name: Joi.string().required(),
    vehicle_number: Joi.string().required(),
    phone: Joi.string().required(),
    vehicle_type: Joi.string().valid('basic', 'advanced', 'icu').default('basic'),
    hospital_id: Joi.string().uuid(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const existing = await query('SELECT id FROM ambulances WHERE user_id = $1', [req.user.id]);
  if (existing.rows.length) return res.status(409).json({ error: 'Ambulance already registered for this user' });

  const ambId = uuidv4();

  await query(
    `INSERT INTO ambulances (id, user_id, driver_name, vehicle_number, phone, vehicle_type, hospital_id, status, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'offline',NOW())`,
    [ambId, req.user.id, value.driver_name, value.vehicle_number, value.phone, value.vehicle_type, value.hospital_id]
  );

  await query(
    `INSERT INTO ambulance_locations (ambulance_id, latitude, longitude, last_updated)
     VALUES ($1, 0, 0, NOW())`,
    [ambId]
  );

  res.status(201).json({ message: 'Ambulance registered successfully', ambulanceId: ambId });
}

// PUT /api/partner/ambulance/status
async function updateAmbulanceStatus(req, res) {
  const { status } = req.body;
  const validStatuses = ['available', 'busy', 'offline'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${validStatuses.join(', ')}` });
  }

  const result = await query(
    `UPDATE ambulances SET status = $1, updated_at = NOW()
     WHERE user_id = $2 RETURNING id, status, vehicle_number`,
    [status, req.user.id]
  );

  if (!result.rows.length) return res.status(404).json({ error: 'Ambulance not found' });
  res.json({ message: 'Status updated', ambulance: result.rows[0] });
}

// GET /api/partner/ambulance/active-sos
async function getActiveSOSForAmbulance(req, res) {
  const result = await query(
    `SELECT s.*, u.name as patient_name, u.phone as patient_phone,
            u.blood_group, u.emergency_contact
     FROM sos_events s
     JOIN users u ON s.user_id = u.id
     WHERE s.status = 'active'
     ORDER BY s.created_at DESC
     LIMIT 10`
  );
  res.json({ events: result.rows });
}

// POST /api/partner/ambulance/accept-sos
async function acceptSOS(req, res) {
  const { sos_id } = req.body;
  if (!sos_id) return res.status(400).json({ error: 'sos_id is required' });

  const amb = await query('SELECT id FROM ambulances WHERE user_id = $1', [req.user.id]);
  if (!amb.rows.length) return res.status(404).json({ error: 'Ambulance not found' });

  const result = await query(
    `UPDATE sos_events SET assigned_ambulance_id = $1, status = 'ambulance_assigned', updated_at = NOW()
     WHERE id = $2 AND status = 'active' RETURNING *`,
    [amb.rows[0].id, sos_id]
  );

  if (!result.rows.length) return res.status(404).json({ error: 'SOS not found or already assigned' });

  await query(
    `UPDATE ambulances SET status = 'busy' WHERE id = $1`,
    [amb.rows[0].id]
  );

  res.json({ message: 'SOS accepted', sos: result.rows[0] });
}

// GET /api/partner/doctor/patients
async function getDoctorPatients(req, res) {
  const result = await query(
    `SELECT DISTINCT u.id, u.name, u.email, u.phone, u.blood_group, u.date_of_birth
     FROM users u
     JOIN preventive_assessments pa ON pa.user_id = u.id
     WHERE pa.assigned_doctor_id = $1
     ORDER BY u.name`,
    [req.user.id]
  );
  res.json({ patients: result.rows });
}

// GET /api/partner/analytics
async function getPartnerAnalytics(req, res) {
  const hospital = await query(
    'SELECT id FROM hospitals WHERE admin_user_id = $1',
    [req.user.id]
  );

  if (!hospital.rows.length) return res.status(404).json({ error: 'Hospital not found' });
  const hospitalId = hospital.rows[0].id;

  const [totalSOS, resolvedSOS, avgResponseTime] = await Promise.all([
    query(`SELECT COUNT(*) FROM sos_events WHERE assigned_hospital_id = $1`, [hospitalId]),
    query(`SELECT COUNT(*) FROM sos_events WHERE assigned_hospital_id = $1 AND status = 'resolved'`, [hospitalId]),
    query(
      `SELECT AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/60) as avg_minutes
       FROM sos_events WHERE assigned_hospital_id = $1 AND status = 'resolved'`,
      [hospitalId]
    ),
  ]);

  res.json({
    analytics: {
      total_sos: parseInt(totalSOS.rows[0].count),
      resolved_sos: parseInt(resolvedSOS.rows[0].count),
      avg_response_time_minutes: parseFloat(avgResponseTime.rows[0].avg_minutes || 0).toFixed(2),
    }
  });
}

module.exports = {
  registerHospital, getHospitalProfile, updateBedCount,
  registerAmbulance, updateAmbulanceStatus, getActiveSOSForAmbulance, acceptSOS,
  getDoctorPatients, getPartnerAnalytics
};