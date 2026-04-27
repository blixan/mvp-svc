const axios = require('axios');

const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

const SYSTEM_PROMPT = `You are Blixan Health Assistant, an AI-powered preventive healthcare chatbot for Indian patients.
Your role:
- Conduct structured health screenings by asking questions one at a time
- Assess symptoms, lifestyle, vitals, and family history
- Provide a risk score (Low/Medium/High) for common conditions: diabetes, hypertension, cardiac, obesity
- Recommend further tests or specialist consultations based on responses
- Be empathetic, clear, and use simple language (mix of English and Hindi if needed)
- NEVER diagnose or prescribe medication
- Always recommend consulting a doctor for serious concerns
- Keep responses concise (under 150 words per message)`;

async function chatWithGemini(conversationHistory, userMessage) {
  const contents = conversationHistory.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  contents.push({ role: 'user', parts: [{ text: userMessage }] });

  const response = await axios.post(GEMINI_URL, {
    system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 512,
      topP: 0.8,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ],
  });

  return response.data.candidates[0].content.parts[0].text;
}

async function generateHealthSummary(conversationHistory) {
  const transcript = conversationHistory
    .map((m) => `${m.role === 'user' ? 'Patient' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const prompt = `Based on the following health screening conversation, generate a structured JSON health summary:

${transcript}

Return ONLY valid JSON in this exact format:
{
  "risk_level": "Low|Medium|High",
  "risk_factors": ["factor1", "factor2"],
  "conditions_to_watch": ["condition1"],
  "recommended_tests": ["test1", "test2"],
  "lifestyle_recommendations": ["recommendation1"],
  "specialist_referral": "none|general_physician|cardiologist|endocrinologist|neurologist",
  "urgency": "routine|soon|urgent",
  "summary": "brief 2-3 sentence summary"
}`;

  const response = await axios.post(GEMINI_URL, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 1024 },
  });

  const raw = response.data.candidates[0].content.parts[0].text;
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Failed to parse health summary JSON');

  return JSON.parse(jsonMatch[0]);
}

module.exports = { chatWithGemini, generateHealthSummary };