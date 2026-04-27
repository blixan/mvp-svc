const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { query } = require('../../config/db');
const { chatWithGemini, generateHealthSummary } = require('./chatAgent');
const { calculateBMI, getBMICategory, calculateDiabetesRisk, calculateCardiacRisk, calculateHypertensionRisk, generateOverallRisk } = require('./riskEngine');
const { extractReportData, generateReportInsights } = require('./reportProcessor');
const { uploadToAzure, generateSASUrl } = require('../../middleware/upload');
const { setEx, get } = require('../../config/redis');

// POST /api/preventive/chat
async function chat(req, res) {
  const { message, session_id } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  const sessionKey = `chat:${req.user.id}:${session_id || 'default'}`;
  const history = (await get(sessionKey)) || [];

  const reply = await chatWithGemini(history, message);

  history.push({ role: 'user', content: message });
  history.push({ role: 'assistant', content: reply });

  // Keep last 30 messages only
  const trimmed = history.slice(-30);
  await setEx(sessionKey, 3600, trimmed);

  res.json({ reply, session_id: session_id || 'default', message_count: trimmed.length });
}

// POST /api/preventive/chat/summarize
async function summarizeChat(req, res) {
  const { session_id } = req.body;
  const sessionKey = `chat:${req.user.id}:${session_id || 'default'}`;
  const history = await get(sessionKey);

  if (!history || history.length < 4) {
    return res.status(400).json({ error: 'Not enough conversation history to summarize' });
  }

  const summary = await generateHealthSummary(history);

  // Save assessment to DB
  const assessmentId = uuidv4();
  await query(
    `INSERT INTO preventive_assessments (id, user_id, assessment_type, risk_level, findings, recommendations, created_at)
     VALUES ($1, $2, 'chat_screening', $3, $4, $5, NOW())`,
    [assessmentId, req.user.id, summary.risk_level, JSON.stringify(summary), JSON.stringify(summary.lifestyle_recommendations)]
  );

  res.json({ summary, assessment_id: assessmentId });
}

// POST /api/preventive/risk-assessment
async function riskAssessment(req, res) {
  const schema = Joi.object({
    age: Joi.number().integer().min(1).max(120).required(),
    gender: Joi.string().valid('male', 'female', 'other').required(),
    weight_kg: Joi.number().required(),
    height_cm: Joi.number().required(),
    systolic_bp: Joi.number().default(120),
    diastolic_bp: Joi.number().default(80),
    fasting_glucose: Joi.number().default(90),
    cholesterol: Joi.number().default(180),
    smoker: Joi.boolean().default(false),
    alcohol: Joi.string().valid('none', 'light', 'moderate', 'heavy').default('none'),
    physical_activity: Joi.string().valid('sedentary', 'light', 'moderate', 'active').default('light'),
    diet_type: Joi.string().valid('balanced', 'high_carb_sugar', 'vegetarian', 'vegan').default('balanced'),
    family_history_diabetes: Joi.boolean().default(false),
    family_history_cardiac: Joi.boolean().default(false),
    stress_level: Joi.string().valid('low', 'medium', 'high').default('medium'),
    salt_intake: Joi.string().valid('low', 'normal', 'high').default('normal'),
  });

  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const bmi = calculateBMI(value.weight_kg, value.height_cm);
  const bmiCategory = getBMICategory(bmi);

  const diabetesRisk = calculateDiabetesRisk({ ...value, bmi });
  const cardiacRisk = calculateCardiacRisk(value);
  const hypertensionRisk = calculateHypertensionRisk(value);
  const overallRisk = generateOverallRisk(diabetesRisk, cardiacRisk, hypertensionRisk);

  const assessmentId = uuidv4();
  await query(
    `INSERT INTO preventive_assessments (id, user_id, assessment_type, risk_level, findings, recommendations, created_at)
     VALUES ($1, $2, 'risk_form', $3, $4, $5, NOW())`,
    [
      assessmentId, req.user.id, overallRisk.overall_risk,
      JSON.stringify({ bmi, bmiCategory, ...overallRisk }),
      JSON.stringify(overallRisk.recommendations)
    ]
  );

  res.json({
    assessment_id: assessmentId,
    bmi,
    bmi_category: bmiCategory,
    ...overallRisk
  });
}

// POST /api/preventive/upload-report
async function uploadReport(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const { report_type, report_date } = req.body;

  const fileUrl = await uploadToAzure(req.file, 'medical-reports');

  // Extract and analyze report with Gemini
  const reportData = await extractReportData(fileUrl, req.file.mimetype);

  // Get basic patient profile for insights
  const userResult = await query(
    'SELECT date_of_birth, blood_group FROM users WHERE id = $1',
    [req.user.id]
  );
  const user = userResult.rows[0];
  const age = user?.date_of_birth
    ? Math.floor((Date.now() - new Date(user.date_of_birth)) / (365.25 * 24 * 60 * 60 * 1000))
    : 30;

  const insights = await generateReportInsights(reportData, {
    age,
    gender: 'unknown',
    blood_group: user?.blood_group || 'unknown',
  });

  const reportId = uuidv4();
  await query(
    `INSERT INTO medical_reports (id, user_id, file_url, report_type, report_date, extracted_data, insights, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
    [reportId, req.user.id, fileUrl, report_type, report_date, JSON.stringify(reportData), JSON.stringify(insights)]
  );

  res.status(201).json({ report_id: reportId, view_url: await generateSASUrl(fileUrl), analysis: reportData, insights });
}

// GET /api/preventive/reports
async function getReports(req, res) {
  const result = await query(
    'SELECT id, report_type, report_date, file_url, insights, created_at FROM medical_reports WHERE user_id = $1 ORDER BY created_at DESC',
    [req.user.id]
  );
  const reports = result.rows;
  for (const report of reports) {
    if (report.file_url) {
      report.view_url = await generateSASUrl(report.file_url);
    }
  }
  res.json({ reports });
}

// GET /api/preventive/assessments
async function getAssessments(req, res) {
  const result = await query(
    'SELECT * FROM preventive_assessments WHERE user_id = $1 ORDER BY created_at DESC',
    [req.user.id]
  );
  res.json({ assessments: result.rows });
}

module.exports = { chat, summarizeChat, riskAssessment, uploadReport, getReports, getAssessments };