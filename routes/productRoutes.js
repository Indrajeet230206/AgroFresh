// Product Routes
const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const path = require('path');
const { ensureAuthenticated, ensureFarmer } = require('../middleware/auth');
const upload = require('../config/cloudinary.js');

// Product routes
router.get('/', productController.getProducts);
router.get('/product/:id', productController.getProductDetail);

// Farmer product routes (protected)
router.get('/farmer/add-product', ensureAuthenticated, ensureFarmer, productController.getAddProductForm);
router.post('/farmer/add-product', ensureAuthenticated, ensureFarmer, upload.single('image'), productController.postAddProduct);
router.get('/farmer/edit-product/:id', ensureAuthenticated, ensureFarmer, productController.getEditProductForm);
router.post('/farmer/edit-product/:id', ensureAuthenticated, ensureFarmer, upload.single('image'), productController.postEditProduct);
router.post('/farmer/delete-product/:id', ensureAuthenticated, ensureFarmer, productController.postDeleteProduct);
router.get('/farmer/products', ensureAuthenticated, ensureFarmer, productController.getMyProducts);

module.exports = router;