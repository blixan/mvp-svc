const axios = require('axios');

const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

async function extractReportData(fileUrl, mimeType = 'application/pdf') {
  // For Azure Blob URLs, fetch the file as base64
  const response = await axios.get(fileUrl, { responseType: 'arraybuffer' });
  const base64Data = Buffer.from(response.data).toString('base64');

  const prompt = `Analyze this medical report and extract key data. Return ONLY valid JSON:
{
  "report_type": "blood_test|urine_test|lipid_profile|thyroid|other",
  "test_date": "YYYY-MM-DD or null",
  "abnormal_values": [
    { "parameter": "name", "value": "number", "unit": "unit", "reference_range": "range", "status": "High|Low|Normal" }
  ],
  "normal_values_count": number,
  "critical_findings": ["finding1"],
  "overall_impression": "brief summary",
  "recommended_followup": "recommendation"
}`;

  const geminiResponse = await axios.post(GEMINI_URL, {
    contents: [{
      role: 'user',
      parts: [
        { inline_data: { mime_type: mimeType, data: base64Data } },
        { text: prompt }
      ]
    }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 1024 },
  });

  const raw = geminiResponse.data.candidates[0].content.parts[0].text;
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Failed to parse report data');

  return JSON.parse(jsonMatch[0]);
}

async function generateReportInsights(reportData, patientProfile) {
  const prompt = `Given this patient profile and medical report data, provide health insights.

Patient: Age ${patientProfile.age}, Gender ${patientProfile.gender}, Blood Group ${patientProfile.blood_group}
Report Data: ${JSON.stringify(reportData)}

Return ONLY valid JSON:
{
  "key_concerns": ["concern1"],
  "positive_findings": ["finding1"],
  "lifestyle_advice": ["advice1"],
  "dietary_recommendations": ["rec1"],
  "specialist_needed": "none|general_physician|cardiologist|endocrinologist|nephrologist",
  "follow_up_in_days": number,
  "patient_friendly_summary": "simple explanation in 3-4 sentences"
}`;

  const response = await axios.post(GEMINI_URL, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
  });

  const raw = response.data.candidates[0].content.parts[0].text;
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Failed to parse insights');

  return JSON.parse(jsonMatch[0]);
}

module.exports = { extractReportData, generateReportInsights };