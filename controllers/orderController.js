// Order Controller
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');

exports.getMyOrders = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'buyer') {
        req.flash('error', 'Please log in as a Buyer to view your orders.');
        return res.redirect('/login');
    }

    try {
        const myOrders = await Order.find({ buyerId: req.session.userId })
            .populate('productId', 'name imagePath price')
            .populate('farmerId', 'name email phone')
            .sort({ orderDate: -1 });

        res.render('orders/my-orders', { orders: myOrders });
    } catch (error) {
        console.error('My Orders Error:', error);
        req.flash('error', 'Error loading your order history.');
        res.redirect('/');
    }
};

exports.postUpdateOrderStatus = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') {
        return res.redirect('/login');
    }

    try {
        const { orderId, newStatus } = req.body;
        const allowedStatuses = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            req.flash('error', 'Invalid order.');
            return res.redirect('/farmer/dashboard');
        }

        if (!allowedStatuses.includes(newStatus)) {
            req.flash('error', 'Invalid order status.');
            return res.redirect('/farmer/dashboard');
        }

        const order = await Order.findOneAndUpdate(
            {
                _id: orderId,
                farmerId: req.session.userId,
                status: { $nin: ['Delivered', 'Cancelled'] }
            },
            { status: newStatus },
            { new: true }
        );

        if (!order) {
            const existingOrder = await Order.findOne({ _id: orderId, farmerId: req.session.userId }).select('status');
            if (existingOrder && ['Delivered', 'Cancelled'].includes(existingOrder.status)) {
                req.flash('error', `Order is already ${existingOrder.status} and its status cannot be changed.`);
            } else {
                req.flash('error', 'Order not found or unauthorized.');
            }
            return res.redirect('/farmer/dashboard');
        }

        if (newStatus === 'Cancelled' && order.productId && order.quantity > 0) {
            await Product.updateOne(
                { _id: order.productId },
                { $inc: { stock: order.quantity } }
            );
        }

        req.flash('success', 'Order status successfully updated to ' + newStatus + '!');
        res.redirect('/farmer/dashboard');

    } catch (error) {
        console.error('Error updating order:', error);
        req.flash('error', 'Could not update the order status.');
        res.redirect('/farmer/dashboard');
    }
};