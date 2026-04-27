const router = require('express').Router();
const { authenticate } = require('../../middleware/auth');
const { upload } = require('../../middleware/upload');
const { chat, summarizeChat, riskAssessment, uploadReport, getReports, getAssessments } = require('./controller');

router.use(authenticate);

router.post('/chat', chat);
router.post('/chat/summarize', summarizeChat);
router.post('/risk-assessment', riskAssessment);
router.post('/upload-report', upload.single('file'), uploadReport);
router.get('/reports', getReports);
router.get('/assessments', getAssessments);

module.exports = router;