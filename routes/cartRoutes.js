// Cart Routes
const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { ensureAuthenticated } = require('../middleware/auth');

router.get('/cart', ensureAuthenticated, cartController.getCart);
router.post('/add-to-cart', cartController.postAddToCart);
router.post('/cart/remove', ensureAuthenticated, cartController.removeFromCart);
router.post('/cart/update', ensureAuthenticated, cartController.updateCartQuantity);
router.post('/checkout', ensureAuthenticated, cartController.postCheckout);
router.get('/my-orders', ensureAuthenticated, cartController.getMyOrders);

module.exports = router;