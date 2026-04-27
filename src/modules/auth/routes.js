const router = require('express').Router();
const { authenticate } = require('../../middleware/auth');
const {
  register, verifyOTP, login, refreshToken,
  logout, forgotPassword, resetPassword
} = require('./controller');

router.post('/register', register);
router.post('/verify-otp', verifyOTP);
router.post('/login', login);
router.post('/refresh-token', refreshToken);
router.post('/logout', authenticate, logout);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

module.exports = router;