// Cart Controller
exports.getCart = async (req, res) => {
    // Allow buyer or farmer
    if (!req.session.userId || !(req.session.role === 'buyer' || req.session.role === 'farmer')) {
        req.flash('error', 'Please log in to view your cart.');
        return res.redirect('/login');
    }

    try {
        const cartItems = req.session.cart || [];
        const cartProductIds = cartItems.map(item => item.productId);

        const Product = require('../models/Product');
        const rawProducts = await Product.find({ _id: { $in: cartProductIds } }).populate('farmerId', '_id');
        const products = rawProducts.filter(p => p.farmerId);

        let grandTotal = 0;

        const populatedCart = products.map(product => {
            const cartSessionItem = cartItems.find(item => item.productId === product._id.toString());
            const qty = cartSessionItem ? cartSessionItem.quantity : 1;
            const itemTotal = product.price * qty;
            grandTotal += itemTotal;

            return {
                _id: product._id,
                name: product.name,
                price: product.price,
                imagePath: product.imagePath,
                farmerId: product.farmerId,
                quantity: qty,
                itemTotal: itemTotal,
                unit: product.unit || 'kg'
            };
        });

        const User = require('../models/User');
        const currentUser = await User.findById(req.session.userId).select('savedAddresses');

        res.render('cart/cart', {
            cart: populatedCart,
            totalAmount: grandTotal,
            savedAddresses: currentUser ? currentUser.savedAddresses : []
        });
    } catch (error) {
        console.error('Cart Error:', error);
        res.status(500).send('Error loading your cart.');
    }
};

exports.postAddToCart = async (req, res) => {
    const mongoose = require('mongoose');
    if (!req.session.userId) {
        if (mongoose.Types.ObjectId.isValid(req.body.productId)) {
            req.session.returnTo = '/product/' + req.body.productId;
        }
        req.flash('error', 'Please log in to add items to your cart.');
        return res.redirect('/login');
    }
    if (!(req.session.role === 'buyer' || req.session.role === 'farmer')) {
        req.flash('error', 'Only buyers and farmers can add items to the cart.');
        return res.redirect('/');
    }

    if (!req.session.cart) req.session.cart = [];

    const productId = req.body.productId;
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
        req.flash('error', 'Quantity must be a whole number of at least 1.');
        return res.redirect(req.get('Referrer') || '/');
    }

    if (!mongoose.Types.ObjectId.isValid(productId)) {
        req.flash('error', 'Invalid product.');
        return res.redirect(req.get('Referrer') || '/');
    }

    // Fetch product to prevent farmer from adding own product or orphaned listing
    const Product = require('../models/Product');
    let product;
    try {
        product = await Product.findById(productId).populate('farmerId', '_id');
    } catch (err) {
        req.flash('error', 'Product not found.');
        return res.redirect(req.get('Referrer') || '/');
    }
    if (!product || !product.farmerId) {
        req.flash('error', 'Product not found.');
        return res.redirect(req.get('Referrer') || '/');
    }
    // Check if logged-in user is the farmer of this product
    if (product.farmerId._id.toString() === req.session.userId) {
        req.flash('error', 'You cannot add your own product to the cart.');
        return res.redirect(req.get('Referrer') || '/');
    }

    if (product.stock < 1) {
        req.flash('error', 'Sorry, ' + product.name + ' is currently out of stock.');
        return res.redirect(req.get('Referrer') || '/');
    }

    const existingItem = req.session.cart.find(item => item.productId === productId);
    const newQuantity = (existingItem ? existingItem.quantity : 0) + quantity;
    if (newQuantity > product.stock) {
        req.flash('error', 'Only ' + product.stock + ' ' + (product.unit || 'kg') + ' available in stock for ' + product.name + '.');
        return res.redirect(req.get('Referrer') || '/');
    }

    if (existingItem) {
        existingItem.quantity = newQuantity;
    } else {
        req.session.cart.push({ productId: productId, quantity: quantity });
    }

    req.flash('success', 'Item added to your cart!');
    res.redirect('/product/' + productId);
};

exports.removeFromCart = (req, res) => {
    if (!req.session.userId || !(req.session.role === 'buyer' || req.session.role === 'farmer')) {
        req.flash('error', 'Please log in to manage your cart.');
        return res.redirect('/login');
    }
    const productId = req.body.productId;
    if (!req.session.cart) req.session.cart = [];
    req.session.cart = req.session.cart.filter(item => item.productId !== String(productId));
    req.flash('success', 'Item removed from your cart.');
    res.redirect('/cart');
};

exports.updateCartQuantity = async (req, res) => {
    if (!req.session.userId || !(req.session.role === 'buyer' || req.session.role === 'farmer')) {
        req.flash('error', 'Please log in to update your cart.');
        return res.redirect('/login');
    }

    const productId = req.body.productId;
    const quantity = Number(req.body.quantity);

    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(productId)) {
        req.flash('error', 'Invalid product.');
        return res.redirect('/cart');
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
        req.flash('error', 'Quantity must be a whole number of at least 1.');
        return res.redirect('/cart');
    }

    try {
        const Product = require('../models/Product');
        const product = await Product.findById(productId);

        if (!product) {
            req.flash('error', 'Product not found.');
            return res.redirect('/cart');
        }

        if (quantity > product.stock) {
            req.flash('error', 'Not enough stock for ' + product.name + '.');
            return res.redirect('/cart');
        }

        if (!req.session.cart) req.session.cart = [];
        const existingItem = req.session.cart.find(item => item.productId === String(productId));
        if (!existingItem) {
            req.flash('error', 'Item not found in your cart.');
            return res.redirect('/cart');
        }

        existingItem.quantity = quantity;
        req.flash('success', 'Cart quantity updated.');
        res.redirect('/cart');
    } catch (error) {
        console.error('Update cart error:', error);
        req.flash('error', 'Could not update cart quantity.');
        res.redirect('/cart');
    }
};

exports.postCheckout = async (req, res) => {
    // Allow buyer or farmer
    if (!req.session.userId || !(req.session.role === 'buyer' || req.session.role === 'farmer')) {
        req.flash('error', 'Please log in to checkout.');
        return res.redirect('/login');
    }

    try {
        const { address } = req.body;
        // Fetch buyer's registered phone number
        const User = require('../models/User');
        const buyer = await User.findById(req.session.userId);
        if (!buyer) {
            req.flash('error', 'Account not found. Please log in again.');
            return res.redirect('/login');
        }
        const phone = buyer.phone ? buyer.phone.trim() : '';
        if (!phone) {
            req.flash('error', 'A registered phone number is required to place an order.');
            return res.redirect('/cart');
        }

        if (!address || address.trim() === '') {
            req.flash('error', 'Please provide a delivery address.');
            return res.redirect('/cart');
        }

        const cartItems = req.session.cart || [];

        if (cartItems.length === 0) {
            req.flash('error', 'Your cart is empty!');
            return res.redirect('/cart');
        }

        const Product = require('../models/Product');
        const Order = require('../models/Order');

        const cartProductIds = cartItems.map(item => item.productId);
        const rawProductsToBuy = await Product.find({ _id: { $in: cartProductIds } }).populate('farmerId', '_id');
        const productsToBuy = rawProductsToBuy.filter(p => p.farmerId);
        const productMap = new Map(productsToBuy.map(p => [p._id.toString(), p]));

        // Pre-validate all items (existence, ownership, quantity, stock) before modifying DB
        const missingIds = cartItems
            .filter(item => !productMap.has(String(item.productId)))
            .map(item => String(item.productId));
        if (missingIds.length > 0) {
            req.session.cart = cartItems.filter(item => productMap.has(String(item.productId)));
            req.flash('error', 'Some items in your cart are no longer available and were removed.');
            return res.redirect('/cart');
        }

        const lineItems = [];
        for (const cartItem of cartItems) {
            const product = productMap.get(String(cartItem.productId));
            const qty = Number(cartItem.quantity);

            if (!Number.isInteger(qty) || qty < 1) {
                req.flash('error', 'Invalid quantity for ' + product.name + '.');
                return res.redirect('/cart');
            }
            if (product.farmerId._id.toString() === req.session.userId) {
                req.flash('error', 'You cannot purchase your own product: ' + product.name);
                return res.redirect('/cart');
            }
            if (product.stock < qty) {
                req.flash('error', 'Not enough stock for ' + product.name + ' (available: ' + product.stock + ').');
                return res.redirect('/cart');
            }

            lineItems.push({ product, qty });
        }

        // Atomically decrement stock and create orders; roll back if any item fails mid-checkout
        const decremented = [];
        const createdOrderIds = [];
        try {
            for (const { product, qty } of lineItems) {
                const updatedProduct = await Product.findOneAndUpdate(
                    { _id: product._id, stock: { $gte: qty } },
                    { $inc: { stock: -qty } },
                    { new: true }
                );

                if (!updatedProduct) {
                    throw new Error('OUT_OF_STOCK:' + product.name);
                }
                decremented.push({ productId: product._id, qty });

                const newOrder = new Order({
                    productId: product._id,
                    buyerId: req.session.userId,
                    farmerId: product.farmerId._id,
                    quantity: qty,
                    unit: product.unit || 'kg',
                    totalPrice: product.price * qty,
                    buyerPhone: phone,
                    buyerAddress: address.trim(),
                    status: 'Pending'
                });
                await newOrder.save();
                createdOrderIds.push(newOrder._id);
            }
        } catch (txErr) {
            // Roll back any stock deductions and orders already created in this attempt
            for (const item of decremented) {
                await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.qty } });
            }
            if (createdOrderIds.length > 0) {
                await Order.deleteMany({ _id: { $in: createdOrderIds } });
            }
            if (txErr.message && txErr.message.startsWith('OUT_OF_STOCK:')) {
                const name = txErr.message.slice('OUT_OF_STOCK:'.length);
                req.flash('error', 'Not enough stock for ' + name + '. Please review your cart.');
                return res.redirect('/cart');
            }
            throw txErr;
        }

        req.session.cart = [];
        req.flash('success', 'Purchase successful! Your details have been sent to the farmer.');
        res.redirect('/');

    } catch (error) {
        console.error('Checkout Error:', error);
        req.flash('error', 'Something went wrong during checkout. Please try again.');
        res.redirect('/cart');
    }
};

exports.getMyOrders = async (req, res) => {
    // Allow buyer or farmer
    if (!req.session.userId || !(req.session.role === 'buyer' || req.session.role === 'farmer')) {
        req.flash('error', 'Please log in to view your orders.');
        return res.redirect('/login');
    }

    try {
        const Order = require('../models/Order');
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