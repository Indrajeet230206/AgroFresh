// Profile Routes
const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const { ensureAuthenticated } = require('../middleware/auth');

router.get('/profile', ensureAuthenticated, profileController.getEditProfile);
router.post('/profile', ensureAuthenticated, profileController.postUpdateProfile);
router.post('/profile/addresses', ensureAuthenticated, profileController.postAddAddress);
router.post('/profile/addresses/delete', ensureAuthenticated, profileController.postDeleteAddress);

module.exports = router;
