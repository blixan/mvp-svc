const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT),
  secure: false,
  requireTLS: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

async function sendOTPEmail(to, otp, name = 'User') {
  console.log(`\n\n-----------------------------------------`);
  console.log(`[DEV MODE] OTP for ${to}: ${otp}`);
  console.log(`-----------------------------------------\n\n`);
  
  try {
    await transporter.sendMail({
      from: `"Blixan Health" <${process.env.SMTP_USER}>`,
      to,
      subject: 'Your Blixan OTP Code',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #eee;border-radius:8px;">
          <h2 style="color:#E53935;">Blixan Health</h2>
          <p>Hi <strong>${name}</strong>,</p>
          <p>Your OTP for verification is:</p>
          <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#E53935;margin:16px 0;">${otp}</div>
          <p>This OTP expires in <strong>5 minutes</strong>. Do not share it with anyone.</p>
          <p style="color:#999;font-size:12px;">If you did not request this, please ignore this email.</p>
        </div>
      `,
    });
  } catch (error) {
    console.warn('⚠️ Could not send OTP email via SMTP:', error.message);
  }
}

async function sendWelcomeEmail(to, name) {
  try {
    await transporter.sendMail({
      from: `"Blixan Health" <${process.env.SMTP_USER}>`,
      to,
      subject: 'Welcome to Blixan Health!',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #eee;border-radius:8px;">
          <h2 style="color:#E53935;">Welcome to Blixan, ${name}! 🎉</h2>
          <p>Your account has been successfully created.</p>
          <p>You can now access emergency services, preventive health screening, and much more.</p>
          <p style="color:#999;font-size:12px;">Stay healthy, Team Blixan.</p>
        </div>
      `,
    });
  } catch (error) {
    console.warn('⚠️ Could not send Welcome email via SMTP:', error.message);
  }
}

async function sendPasswordResetEmail(to, name, otp) {
  console.log(`\n\n-----------------------------------------`);
  console.log(`[DEV MODE] Password Reset OTP for ${to}: ${otp}`);
  console.log(`-----------------------------------------\n\n`);

  try {
    await transporter.sendMail({
      from: `"Blixan Health" <${process.env.SMTP_USER}>`,
      to,
      subject: 'Blixan Password Reset OTP',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #eee;border-radius:8px;">
          <h2 style="color:#E53935;">Password Reset</h2>
          <p>Hi <strong>${name}</strong>,</p>
          <p>Use the OTP below to reset your password:</p>
          <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#E53935;margin:16px 0;">${otp}</div>
          <p>Expires in <strong>5 minutes</strong>.</p>
        </div>
      `,
    });
  } catch (error) {
    console.warn('⚠️ Could not send Password Reset email via SMTP:', error.message);
  }
}

module.exports = { sendOTPEmail, sendWelcomeEmail, sendPasswordResetEmail };