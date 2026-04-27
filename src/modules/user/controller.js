const Joi = require('joi');
const { query } = require('../../config/db');
const { uploadToAzure, deleteFromAzure, generateSASUrl } = require('../../middleware/upload');

// GET /api/user/profile
async function getProfile(req, res) {
  const result = await query(
    `SELECT id, name, email, phone, role, profile_pic, date_of_birth,
            blood_group, address, emergency_contact, created_at, last_login
     FROM users WHERE id = $1`,
    [req.user.id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'User not found' });
  const user = result.rows[0];
  if (user.profile_pic) {
    user.profile_pic = await generateSASUrl(user.profile_pic);
  }
  res.json({ user });
}

// PUT /api/user/profile
async function updateProfile(req, res) {
  const schema = Joi.object({
    name: Joi.string().min(2).max(100),
    phone: Joi.string().pattern(/^[6-9]\d{9}$/),
    date_of_birth: Joi.date().iso(),
    blood_group: Joi.string().valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'),
    address: Joi.object({
      street: Joi.string(),
      city: Joi.string(),
      state: Joi.string(),
      pincode: Joi.string(),
    }),
    emergency_contact: Joi.object({
      name: Joi.string(),
      phone: Joi.string(),
      relation: Joi.string(),
    }),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const fields = [];
  const values = [];
  let idx = 1;

  for (const [key, val] of Object.entries(value)) {
    if (val !== undefined) {
      fields.push(`${key} = $${idx}`);
      values.push(typeof val === 'object' ? JSON.stringify(val) : val);
      idx++;
    }
  }

  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

  values.push(req.user.id);
  const result = await query(
    `UPDATE users SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING id, name, email, phone`,
    values
  );

  res.json({ message: 'Profile updated', user: result.rows[0] });
}

// POST /api/user/profile-pic
async function uploadProfilePic(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  // Delete old profile pic if exists
  const existing = await query('SELECT profile_pic FROM users WHERE id = $1', [req.user.id]);
  if (existing.rows[0]?.profile_pic) {
    await deleteFromAzure(existing.rows[0].profile_pic).catch(() => {});
  }

  const url = await uploadToAzure(req.file, 'profile-pics');
  await query('UPDATE users SET profile_pic = $1, updated_at = NOW() WHERE id = $2', [url, req.user.id]);

  res.json({ message: 'Profile picture updated', url: await generateSASUrl(url) });
}

// GET /api/user/health-records
async function getHealthRecords(req, res) {
  const result = await query(
    `SELECT * FROM health_records WHERE user_id = $1 ORDER BY created_at DESC`,
    [req.user.id]
  );
  const records = result.rows;
  for (const record of records) {
    if (record.file_url) {
      record.view_url = await generateSASUrl(record.file_url);
    }
  }
  res.json({ records });
}

// POST /api/user/health-records
async function addHealthRecord(req, res) {
  const schema = Joi.object({
    record_type: Joi.string().valid('prescription', 'lab_report', 'scan', 'vaccination', 'other').required(),
    title: Joi.string().max(200).required(),
    notes: Joi.string().max(1000),
    record_date: Joi.date().iso().required(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  let fileUrl = null;
  if (req.file) {
    fileUrl = await uploadToAzure(req.file, 'health-records');
  }

  const result = await query(
    `INSERT INTO health_records (user_id, record_type, title, notes, file_url, record_date, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *`,
    [req.user.id, value.record_type, value.title, value.notes, fileUrl, value.record_date]
  );

  const record = result.rows[0];
  if (record.file_url) {
    record.view_url = await generateSASUrl(record.file_url);
  }

  res.status(201).json({ message: 'Health record added', record });
}

// DELETE /api/user/health-records/:id
async function deleteHealthRecord(req, res) {
  const result = await query(
    'SELECT * FROM health_records WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Record not found' });

  if (result.rows[0].file_url) {
    await deleteFromAzure(result.rows[0].file_url).catch(() => {});
  }

  await query('DELETE FROM health_records WHERE id = $1', [req.params.id]);
  res.json({ message: 'Health record deleted' });
}

module.exports = { getProfile, updateProfile, uploadProfilePic, getHealthRecords, addHealthRecord, deleteHealthRecord };