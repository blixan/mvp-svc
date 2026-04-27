const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { query } = require('../../config/db');
const { setEx, get, del } = require('../../config/redis');
const { sendOTPEmail, sendWelcomeEmail, sendPasswordResetEmail } = require('./emailService');

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function generateTokens(userId, role) {
  const accessToken = jwt.sign({ userId, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
  const refreshToken = jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  });
  return { accessToken, refreshToken };
}

// POST /api/auth/register
async function register(req, res) {
  const schema = Joi.object({
    name: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    phone: Joi.string().pattern(/^[6-9]\d{9}$/).required(),
    password: Joi.string().min(8).required(),
    role: Joi.string().valid('patient', 'doctor', 'ambulance', 'hospital_admin').default('patient'),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const { name, email, phone, password, role } = value;

  const existing = await query('SELECT id FROM users WHERE email = $1 OR phone = $2', [email, phone]);
  if (existing.rows.length) return res.status(409).json({ error: 'Email or phone already registered' });

  const hashedPassword = await bcrypt.hash(password, 12);
  const otp = generateOTP();

  // Store pending registration in Redis
  await setEx(`register:${email}`, parseInt(process.env.OTP_EXPIRY), {
    name, email, phone, password: hashedPassword, role, otp
  });

  await sendOTPEmail(email, otp, name);

  res.status(200).json({ message: 'OTP sent to your email. Please verify to complete registration.' });
}

// POST /api/auth/verify-otp
async function verifyOTP(req, res) {
  const { email, otp } = req.body;
  if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required' });

  const pending = await get(`register:${email}`);
  if (!pending) return res.status(400).json({ error: 'OTP expired or invalid. Please register again.' });
  if (pending.otp !== otp) return res.status(400).json({ error: 'Incorrect OTP' });

  const result = await query(
    `INSERT INTO users (id, name, email, phone, password, role, is_active, email_verified, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, true, true, NOW()) RETURNING id, name, email, role`,
    [uuidv4(), pending.name, pending.email, pending.phone, pending.password, pending.role]
  );

  await del(`register:${email}`);
  const user = result.rows[0];
  const { accessToken, refreshToken } = generateTokens(user.id, user.role);

  // Store refresh token
  await setEx(`refresh:${user.id}`, 30 * 24 * 60 * 60, { token: refreshToken });

  await sendWelcomeEmail(email, pending.name);

  res.status(201).json({ message: 'Registration successful', user, accessToken, refreshToken });
}

// POST /api/auth/login
async function login(req, res) {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const { email, password } = value;

  const result = await query('SELECT * FROM users WHERE email = $1', [email]);
  if (!result.rows.length) return res.status(401).json({ error: 'Invalid email or password' });

  const user = result.rows[0];
  if (!user.is_active) return res.status(403).json({ error: 'Account deactivated. Contact support.' });
  if (!user.email_verified) return res.status(403).json({ error: 'Email not verified' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

  const { accessToken, refreshToken } = generateTokens(user.id, user.role);
  await setEx(`refresh:${user.id}`, 30 * 24 * 60 * 60, { token: refreshToken });

  await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

  res.json({
    message: 'Login successful',
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    accessToken,
    refreshToken,
  });
}

// POST /api/auth/refresh-token
async function refreshToken(req, res) {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

  const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  const stored = await get(`refresh:${decoded.userId}`);
  if (!stored || stored.token !== refreshToken) {
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }

  const result = await query('SELECT id, role FROM users WHERE id = $1', [decoded.userId]);
  if (!result.rows.length) return res.status(401).json({ error: 'User not found' });

  const user = result.rows[0];
  const { accessToken, refreshToken: newRefreshToken } = generateTokens(user.id, user.role);
  await setEx(`refresh:${user.id}`, 30 * 24 * 60 * 60, { token: newRefreshToken });

  res.json({ accessToken, refreshToken: newRefreshToken });
}

// POST /api/auth/logout
async function logout(req, res) {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    await setEx(`blacklist:${token}`, 7 * 24 * 60 * 60, { revoked: true });
  }
  await del(`refresh:${req.user.id}`);
  res.json({ message: 'Logged out successfully' });
}

// POST /api/auth/forgot-password
async function forgotPassword(req, res) {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const result = await query('SELECT id, name FROM users WHERE email = $1', [email]);
  if (!result.rows.length) return res.status(200).json({ message: 'If this email exists, an OTP has been sent.' });

  const user = result.rows[0];
  const otp = generateOTP();
  await setEx(`reset:${email}`, parseInt(process.env.OTP_EXPIRY), { otp, userId: user.id });
  await sendPasswordResetEmail(email, user.name, otp);

  res.json({ message: 'If this email exists, an OTP has been sent.' });
}

// POST /api/auth/reset-password
async function resetPassword(req, res) {
  const { email, otp, newPassword } = req.body;
  if (!email || !otp || !newPassword) return res.status(400).json({ error: 'All fields are required' });
  if (newPassword.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

  const stored = await get(`reset:${email}`);
  if (!stored || stored.otp !== otp) return res.status(400).json({ error: 'Invalid or expired OTP' });

  const hashed = await bcrypt.hash(newPassword, 12);
  await query('UPDATE users SET password = $1 WHERE id = $2', [hashed, stored.userId]);
  await del(`reset:${email}`);

  res.json({ message: 'Password reset successfully' });
}

module.exports = { register, verifyOTP, login, refreshToken, logout, forgotPassword, resetPassword };