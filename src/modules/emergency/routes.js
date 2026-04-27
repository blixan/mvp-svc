const router = require('express').Router();
const { authenticate, authorize } = require('../../middleware/auth');
const {
  triggerSOS, getSOSStatus, resolvesSOS,
  getSOSHistory, getNearbyHospitals, updateAmbulanceLocation
} = require('./controller');

router.use(authenticate);

router.post('/sos', triggerSOS);
router.get('/sos/history', getSOSHistory);
router.get('/sos/:id', getSOSStatus);
router.put('/sos/:id/resolve', resolvesSOS);

router.get('/hospitals/nearby', getNearbyHospitals);

router.put('/ambulance/location', authorize('ambulance'), updateAmbulanceLocation);

module.exports = router;