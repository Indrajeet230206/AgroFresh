// Admin Routes
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { ensureAuthenticated, ensureAdmin } = require('../middleware/auth');

router.get('/admin/dashboard', ensureAuthenticated, ensureAdmin, adminController.getAdminDashboard);
router.post('/admin/delete-user/:id', ensureAuthenticated, ensureAdmin, adminController.postDeleteUser);

module.exports = router;