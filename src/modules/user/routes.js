const router = require('express').Router();
const { authenticate, authorize } = require('../../middleware/auth');
const { upload } = require('../../middleware/upload');
const {
  getProfile, updateProfile, uploadProfilePic,
  getHealthRecords, addHealthRecord, deleteHealthRecord
} = require('./controller');

router.use(authenticate);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.post('/profile-pic', upload.single('file'), uploadProfilePic);

router.get('/health-records', getHealthRecords);
router.post('/health-records', upload.single('file'), addHealthRecord);
router.delete('/health-records/:id', deleteHealthRecord);

module.exports = router;