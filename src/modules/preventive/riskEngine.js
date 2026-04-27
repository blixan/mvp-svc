// Rule-based risk scoring engine for preventive health screening

function calculateBMI(weightKg, heightCm) {
  const heightM = heightCm / 100;
  return parseFloat((weightKg / (heightM * heightM)).toFixed(1));
}

function getBMICategory(bmi) {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

function calculateDiabetesRisk(data) {
  let score = 0;
  const { age, bmi, family_history_diabetes, fasting_glucose, physical_activity, diet_type } = data;

  if (age >= 45) score += 2;
  else if (age >= 35) score += 1;

  if (bmi >= 30) score += 3;
  else if (bmi >= 25) score += 2;

  if (family_history_diabetes) score += 2;
  if (fasting_glucose >= 126) score += 4;
  else if (fasting_glucose >= 100) score += 2;

  if (physical_activity === 'sedentary') score += 2;
  else if (physical_activity === 'light') score += 1;

  if (diet_type === 'high_carb_sugar') score += 2;

  return {
    score,
    level: score >= 8 ? 'High' : score >= 4 ? 'Medium' : 'Low',
    max_score: 15,
  };
}

function calculateCardiacRisk(data) {
  let score = 0;
  const { age, gender, systolic_bp, cholesterol, smoker, family_history_cardiac, stress_level } = data;

  if (age >= 55) score += 3;
  else if (age >= 45) score += 2;
  else if (age >= 35) score += 1;

  if (gender === 'male') score += 1;

  if (systolic_bp >= 160) score += 3;
  else if (systolic_bp >= 140) score += 2;
  else if (systolic_bp >= 120) score += 1;

  if (cholesterol >= 240) score += 3;
  else if (cholesterol >= 200) score += 1;

  if (smoker) score += 3;
  if (family_history_cardiac) score += 2;

  if (stress_level === 'high') score += 2;
  else if (stress_level === 'medium') score += 1;

  return {
    score,
    level: score >= 10 ? 'High' : score >= 5 ? 'Medium' : 'Low',
    max_score: 17,
  };
}

function calculateHypertensionRisk(data) {
  let score = 0;
  const { age, systolic_bp, diastolic_bp, salt_intake, stress_level, smoker, alcohol } = data;

  if (age >= 60) score += 2;
  else if (age >= 40) score += 1;

  if (systolic_bp >= 140 || diastolic_bp >= 90) score += 4;
  else if (systolic_bp >= 130 || diastolic_bp >= 80) score += 2;

  if (salt_intake === 'high') score += 2;
  if (stress_level === 'high') score += 2;
  if (smoker) score += 2;
  if (alcohol === 'heavy') score += 2;

  return {
    score,
    level: score >= 8 ? 'High' : score >= 4 ? 'Medium' : 'Low',
    max_score: 14,
  };
}

function generateOverallRisk(diabetesRisk, cardiacRisk, hypertensionRisk) {
  const levels = { Low: 0, Medium: 1, High: 2 };
  const max = Math.max(levels[diabetesRisk.level], levels[cardiacRisk.level], levels[hypertensionRisk.level]);
  const overall = Object.keys(levels).find((k) => levels[k] === max);

  const recommendations = [];
  if (diabetesRisk.level !== 'Low') recommendations.push('HbA1c and fasting glucose test');
  if (cardiacRisk.level !== 'Low') recommendations.push('ECG and lipid profile test');
  if (hypertensionRisk.level !== 'Low') recommendations.push('Regular BP monitoring');
  if (overall === 'High') recommendations.push('Consult a physician within 1 week');

  return {
    overall_risk: overall,
    diabetes: diabetesRisk,
    cardiac: cardiacRisk,
    hypertension: hypertensionRisk,
    recommendations,
  };
}

module.exports = { calculateBMI, getBMICategory, calculateDiabetesRisk, calculateCardiacRisk, calculateHypertensionRisk, generateOverallRisk };