// Farmer Routes
const express = require('express');
const router = express.Router();
const farmerController = require('../controllers/farmerController');
const { ensureAuthenticated, ensureFarmer } = require('../middleware/auth');

// Farmer routes (non-product related)
router.get('/farmer/dashboard', ensureAuthenticated, ensureFarmer, farmerController.getFarmerDashboard);
router.post('/farmer/update-order', ensureAuthenticated, ensureFarmer, farmerController.postUpdateOrderStatus);

// Public farmer storefront & verified buyer review
router.get('/farmer/:id', farmerController.getFarmerProfile);
router.post('/farmer/:id/review', ensureAuthenticated, farmerController.postFarmerReview);

module.exports = router;