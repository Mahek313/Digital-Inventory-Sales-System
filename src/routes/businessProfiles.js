const express = require('express');
const { profiles, getDemoDatabase, seedDemoProfile, listBusinessProfiles } = require('../demoProfiles');
const router = express.Router();

router.get('/', (req, res) => {
  res.json({ success: true, data: listBusinessProfiles(req.get('x-stockwise-business-profile') || 'existing') });
});

router.post('/:profileId/demo-data', (req, res) => {
  const { profileId } = req.params;
  if (!profiles.some(profile => profile.id === profileId)) {
    return res.status(404).json({ success: false, error: { code: 'BUSINESS_PROFILE_NOT_FOUND', message: 'Business profile not found.' } });
  }
  const action = req.body?.action || 'load';
  try {
    const result = seedDemoProfile(profileId, action);
    return res.status(result.already_loaded ? 200 : 201).json({ success: true, data: result });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, error: { code: error.code, message: error.message } });
    throw error;
  }
});

router.get('/:profileId/demo-data', (req, res) => {
  const profile = profiles.find(item => item.id === req.params.profileId);
  if (!profile) return res.status(404).json({ success: false, error: { code: 'BUSINESS_PROFILE_NOT_FOUND', message: 'Business profile not found.' } });
  const data = listBusinessProfiles().profiles.find(item => item.id === profile.id);
  res.json({ success: true, data: data.status });
});

module.exports = router;
