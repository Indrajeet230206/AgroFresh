// Farmer Controller
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Review = require('../models/Review');

// Reusable aggregation helper for farmer average rating & review count
const getFarmerRatingStats = async (farmerId) => {
    if (!mongoose.Types.ObjectId.isValid(farmerId)) {
        return { avgRating: 0, reviewCount: 0 };
    }
    const [stats] = await Review.aggregate([
        { $match: { farmerId: new mongoose.Types.ObjectId(farmerId) } },
        {
            $group: {
                _id: '$farmerId',
                avgRating: { $avg: '$rating' },
                reviewCount: { $sum: 1 }
            }
        }
    ]);
    return {
        avgRating: stats ? Number(stats.avgRating.toFixed(1)) : 0,
        reviewCount: stats ? stats.reviewCount : 0
    };
};

exports.getFarmerRatingStats = getFarmerRatingStats;

exports.getFarmerDashboard = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') {
        req.flash('error', 'Please log in as a Farmer to view your dashboard.');
        return res.redirect('/login');
    }

    try {
        const farmerId = req.session.userId;

        // Fetch all products uploaded by this specific farmer
        const myProducts = await Product.find({ farmerId: farmerId });

        // Fetch all orders placed for this farmer's products
        const myOrders = await Order.find({ farmerId: farmerId })
            .populate('buyerId', 'name email')
            .populate('productId', 'name price')
            .sort({ orderDate: -1 });

        // Render the page and send the data to the template
        res.render('farmer/dashboard', {
            products: myProducts,
            orders: myOrders
        });

    } catch (error) {
        console.error('Dashboard Error:', error);
        req.flash('error', 'Error loading your dashboard.');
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

        // Prevent changing status once an order is finalized (Delivered or Cancelled)
        const updatedOrder = await Order.findOneAndUpdate(
            {
                _id: orderId,
                farmerId: req.session.userId,
                status: { $nin: ['Delivered', 'Cancelled'] }
            },
            { status: newStatus },
            { new: true }
        );

        if (!updatedOrder) {
            const existingOrder = await Order.findOne({ _id: orderId, farmerId: req.session.userId }).select('status');
            if (existingOrder && ['Delivered', 'Cancelled'].includes(existingOrder.status)) {
                req.flash('error', `Order is already ${existingOrder.status} and its status cannot be changed.`);
            } else {
                req.flash('error', 'Order not found or you do not have permission to update it.');
            }
            return res.redirect('/farmer/dashboard');
        }

        // Restore product stock once when an order is cancelled
        if (newStatus === 'Cancelled' && updatedOrder.productId && updatedOrder.quantity > 0) {
            await Product.updateOne(
                { _id: updatedOrder.productId },
                { $inc: { stock: updatedOrder.quantity } }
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

exports.getFarmerProfile = async (req, res) => {
    const farmerId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(farmerId)) {
        req.flash('error', 'Invalid farmer profile.');
        return res.redirect('/');
    }

    try {
        const farmer = await User.findOne({ _id: farmerId, role: 'farmer' })
            .select('name email phone bio farmLocation createdAt');
        if (!farmer) {
            req.flash('error', 'Farmer profile not found.');
            return res.redirect('/');
        }

        const [products, ratingStats, reviews] = await Promise.all([
            Product.find({ farmerId: farmer._id }).sort({ createdAt: -1 }),
            getFarmerRatingStats(farmer._id),
            Review.find({ farmerId: farmer._id })
                .populate('buyerId', 'name')
                .sort({ updatedAt: -1 })
        ]);

        let canReview = false;
        let existingReview = null;
        const currentUserId = req.session.userId ? String(req.session.userId) : null;

        if (currentUserId && currentUserId !== farmer._id.toString()) {
            const hasDelivered = await Order.exists({
                buyerId: currentUserId,
                farmerId: farmer._id,
                status: 'Delivered'
            });
            canReview = Boolean(hasDelivered);
            if (canReview) {
                existingReview = reviews.find(
                    r => r.buyerId && r.buyerId._id.toString() === currentUserId
                ) || null;
            }
        }

        res.render('farmer/profile', {
            farmer,
            products,
            ratingStats,
            reviews,
            canReview,
            existingReview
        });
    } catch (error) {
        console.error('Farmer Profile Error:', error);
        req.flash('error', 'Error loading farmer profile.');
        res.redirect('/');
    }
};

exports.postFarmerReview = async (req, res) => {
    const farmerId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(farmerId)) {
        req.flash('error', 'Invalid farmer profile.');
        return res.redirect('/');
    }

    if (String(req.session.userId) === farmerId) {
        req.flash('error', 'You cannot rate your own farm profile.');
        return res.redirect(`/farmer/${farmerId}`);
    }

    try {
        const farmer = await User.findOne({ _id: farmerId, role: 'farmer' }).select('_id');
        if (!farmer) {
            req.flash('error', 'Farmer not found.');
            return res.redirect('/');
        }

        const hasDelivered = await Order.exists({
            buyerId: req.session.userId,
            farmerId: farmer._id,
            status: 'Delivered'
        });
        if (!hasDelivered) {
            req.flash('error', 'Only buyers with a delivered order from this farmer can leave a rating.');
            return res.redirect(`/farmer/${farmerId}`);
        }

        const rating = Number(req.body.rating);
        const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            req.flash('error', 'Please choose a rating between 1 and 5 stars.');
            return res.redirect(`/farmer/${farmerId}#reviews`);
        }
        if (comment.length > 500) {
            req.flash('error', 'Review comment must not exceed 500 characters.');
            return res.redirect(`/farmer/${farmerId}#reviews`);
        }

        await Review.findOneAndUpdate(
            { farmerId: farmer._id, buyerId: req.session.userId },
            { rating, comment },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        req.flash('success', 'Thank you! Your farmer rating has been saved.');
        res.redirect(`/farmer/${farmerId}#reviews`);
    } catch (error) {
        console.error('Post Farmer Review Error:', error);
        req.flash('error', 'Could not save your review.');
        res.redirect(`/farmer/${farmerId}`);
    }
};