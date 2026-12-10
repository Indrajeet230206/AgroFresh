// Auth Routes
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// Auth routes
router.get('/login', authController.getLogin);
router.get('/signup', authController.getSignup);
router.post('/register', authController.postSignup);
router.post('/login', authController.postLogin);
router.get('/logout', authController.getLogout);

module.exports = router;