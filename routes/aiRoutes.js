// AI Routes
const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const path = require('path');
const { ensureAuthenticated, ensureFarmer } = require('../middleware/auth');
const upload = require('../config/cloudinary.js');

// AI routes (farmer only)
router.get('/farmer/disease-ai', ensureAuthenticated, ensureFarmer, aiController.getDiseaseAI);
router.post('/farmer/disease-ai', ensureAuthenticated, ensureFarmer, upload.single('image'), aiController.postDiseaseAI);
router.get('/farmer/soil-ai', ensureAuthenticated, ensureFarmer, aiController.getSoilAI);
router.post('/farmer/soil-ai', ensureAuthenticated, ensureFarmer, upload.single('image'), aiController.postSoilAI);

module.exports = router;