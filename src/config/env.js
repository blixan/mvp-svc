const required = [
  'PORT', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD',
  'REDIS_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET',
  'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_REGION', 'AWS_S3_BUCKET',
  'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS',
  'GEMINI_API_KEY', 'FRONTEND_URL'
];

function validateEnv() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error('❌ Missing required env variables:', missing.join(', '));
    process.exit(1);
  }
  console.log('✅ Environment variables validated');
}

module.exports = { validateEnv };