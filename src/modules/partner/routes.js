const router = require('express').Router();
const { authenticate, authorize } = require('../../middleware/auth');
const {
  registerHospital, getHospitalProfile, updateBedCount,
  registerAmbulance, updateAmbulanceStatus, getActiveSOSForAmbulance, acceptSOS,
  getDoctorPatients, getPartnerAnalytics
} = require('./controller');

router.use(authenticate);

// Hospital routes
router.post('/hospital/register', authorize('hospital_admin'), registerHospital);
router.get('/hospital/profile', authorize('hospital_admin'), getHospitalProfile);
router.put('/hospital/beds', authorize('hospital_admin'), updateBedCount);
router.get('/hospital/analytics', authorize('hospital_admin'), getPartnerAnalytics);

// Ambulance routes
router.post('/ambulance/register', authorize('ambulance'), registerAmbulance);
router.put('/ambulance/status', authorize('ambulance'), updateAmbulanceStatus);
router.get('/ambulance/active-sos', authorize('ambulance'), getActiveSOSForAmbulance);
router.post('/ambulance/accept-sos', authorize('ambulance'), acceptSOS);

// Doctor routes
router.get('/doctor/patients', authorize('doctor'), getDoctorPatients);

module.exports = router;