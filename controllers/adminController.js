// Admin Controller
exports.getAdminDashboard = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'admin') {
        req.flash('error', 'Access Denied. Admins only.');
        return res.redirect('/');
    }

    try {
        const User = require('../models/User');
        const Product = require('../models/Product');
        const Order = require('../models/Order');

        const allUsers = await User.find({});
        const allProducts = await Product.find({}).populate('farmerId', 'name email phone');
        const allOrders = await Order.find({})
            .populate('buyerId', 'name email')
            .populate('farmerId', 'name email')
            .populate('productId', 'name price');

        res.render('admin/dashboard', {
            users: allUsers,
            products: allProducts,
            orders: allOrders
        });

    } catch (error) {
        console.error('Admin Dashboard Error:', error);
        req.flash('error', 'Error loading the admin panel.');
        res.redirect('/');
    }
};

exports.postDeleteUser = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'admin') {
        req.flash('error', 'Access Denied. Admins only.');
        return res.redirect('/');
    }

    const mongoose = require('mongoose');
    const userId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        req.flash('error', 'Invalid user ID.');
        return res.redirect('/admin/dashboard');
    }

    if (String(req.session.userId) === String(userId)) {
        req.flash('error', 'You cannot delete your own admin account.');
        return res.redirect('/admin/dashboard');
    }

    try {
        const User = require('../models/User');
        const deleted = await User.findOneAndDelete({ _id: userId, role: { $ne: 'admin' } });
        if (!deleted) {
            req.flash('error', 'User not found or cannot be deleted.');
            return res.redirect('/admin/dashboard');
        }
        req.flash('success', `Deleted ${deleted.name} and any associated listings.`);
        res.redirect('/admin/dashboard');
    } catch (error) {
        console.error('Delete User Error:', error);
        req.flash('error', 'Could not delete the user.');
        res.redirect('/admin/dashboard');
    }
};