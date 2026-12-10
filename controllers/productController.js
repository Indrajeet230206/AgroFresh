// Product Controller
const Product = require('../models/Product');

// Validation helper
const validateProduct = (req, { requireImage = false } = {}) => {
    const errors = [];

    // name: required, string, trim, min length 1
    if (!req.body.name || typeof req.body.name !== 'string' || req.body.name.trim().length === 0) {
        errors.push('Product name is required');
    }

    // category: required, string, trim
    if (!req.body.category || typeof req.body.category !== 'string' || req.body.category.trim().length === 0) {
        errors.push('Product category is required');
    }

    // price: required, number, > 0
    const rawPrice = typeof req.body.price === 'string' ? req.body.price.trim() : req.body.price;
    const priceVal = Number(rawPrice);
    if (rawPrice === '' || rawPrice === undefined || !Number.isFinite(priceVal) || priceVal <= 0) {
        errors.push('Product price must be a positive number greater than zero');
    }

    // description: optional, string, max length 500
    if (req.body.description && typeof req.body.description === 'string' && req.body.description.length > 500) {
        errors.push('Product description must not exceed 500 characters');
    }

    // stock: optional, if provided must be integer >= 0
    if (req.body.stock !== undefined && String(req.body.stock).trim() !== '') {
        const stockVal = Number(String(req.body.stock).trim());
        if (!Number.isInteger(stockVal) || stockVal < 0) {
            errors.push('Product stock must be a non-negative integer');
        }
    }

    // unit: required, must be one of 'kg', 'g', 'litre', 'dozen', 'piece', 'bunch', 'quintal'
    const validUnits = ['kg', 'g', 'litre', 'dozen', 'piece', 'bunch', 'quintal'];
    const unitVal = typeof req.body.unit === 'string' ? req.body.unit.trim() : req.body.unit;
    if (!unitVal || !validUnits.includes(unitVal)) {
        errors.push('Product unit must be one of: kg, g, litre, dozen, piece, bunch, quintal');
    }

    if (requireImage && !req.file) {
        errors.push('Product image is required');
    }

    return errors;
};

exports.validateProduct = validateProduct;

// ObjectId validation helper
const isValidObjectId = (id) => {
    const mongoose = require('mongoose');
    return mongoose.Types.ObjectId.isValid(id);
};

// Escape special regex characters in user search input to prevent ReDoS
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.getProducts = async (req, res) => {
    try {
        let query = {};
        const searchTerm = typeof req.query.search === 'string' ? req.query.search.trim() : '';

        // If user searched for something
        if (searchTerm) {
            query.name = { $regex: escapeRegex(searchTerm), $options: 'i' };
        }

        // If user clicked a category
        if (req.query.category && req.query.category !== 'All') {
            query.category = req.query.category;
        }

        const rawProducts = await Product.find(query).populate('farmerId', 'name farmLocation');
        const products = rawProducts.filter(p => p.farmerId);

        res.render('products/products', {
            products: products,
            currentCategory: req.query.category || 'All',
            searchQuery: searchTerm
        });
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).send('Error loading the marketplace.');
    }
};

exports.getProductDetail = async (req, res) => {
    // Validate product ID
    if (!isValidObjectId(req.params.id)) {
        req.flash('error', 'Invalid product ID.');
        return res.redirect('/');
    }

    try {
        const product = await Product.findById(req.params.id).populate('farmerId', 'name email phone bio farmLocation');

        if (!product || !product.farmerId) {
            req.flash('error', 'Product not found.');
            return res.redirect('/');
        }

        const { getFarmerRatingStats } = require('./farmerController');
        const [farmerRating, rawRelated] = await Promise.all([
            getFarmerRatingStats(product.farmerId._id),
            Product.find({
                category: product.category,
                _id: { $ne: product._id },
                stock: { $gt: 0 }
            }).populate('farmerId', 'name').limit(8)
        ]);
        const relatedProducts = rawRelated.filter(p => p.farmerId).slice(0, 4);

        res.render('products/product-detail', { product, farmerRating, relatedProducts });
    } catch (error) {
        console.error('Error fetching product details:', error);
        req.flash('error', 'Error loading the product page.');
        res.redirect('/');
    }
};

exports.getAddProductForm = (req, res) => {
    res.render('farmer/add-product');
};

exports.postAddProduct = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') {
        req.flash('error', 'Please log in as a Farmer to add products.');
        return res.redirect('/login');
    }

    // Run validation
    const errors = validateProduct(req, { requireImage: true });
    if (errors.length > 0) {
        // Flash all errors
        errors.forEach(err => req.flash('error', err));
        return res.redirect('/farmer/add-product');
    }

    try {
        const { name, category, price, description, stock, unit } = req.body;
        const imagePath = req.file ? req.file.path : undefined;

        const realFarmerId = req.session.userId;

        const newProduct = new Product({
            name: name.trim(),
            category: category.trim(),
            price: parseFloat(price),
            description: description ? description.trim() : undefined,
            imagePath: imagePath,
            stock: stock !== undefined && stock !== '' ? parseInt(stock, 10) : 100, // default if not provided
            unit: typeof unit === 'string' ? unit.trim() : unit,
            farmerId: realFarmerId
        });

        await newProduct.save();

        req.flash('success', 'Product published successfully!');
        res.redirect('/');

    } catch (error) {
        console.error('Error saving product:', error);
        req.flash('error', 'There was an error uploading the product.');
        res.redirect('/farmer/add-product');
    }
};

exports.getEditProductForm = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') return res.redirect('/login');

    // Validate product ID
    if (!isValidObjectId(req.params.id)) {
        req.flash('error', 'Invalid product ID.');
        return res.redirect('/farmer/products');
    }

    try {
        const product = await Product.findOne({ _id: req.params.id, farmerId: req.session.userId });
        if (!product) {
            req.flash('error', 'Product not found.');
            return res.redirect('/farmer/products');
        }
        res.render('farmer/edit-product', { product: product });
    } catch (error) {
        console.error('Error loading edit form:', error);
        res.redirect('/farmer/products');
    }
};

exports.postEditProduct = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') return res.redirect('/login');

    // Validate product ID
    if (!isValidObjectId(req.params.id)) {
        req.flash('error', 'Invalid product ID.');
        return res.redirect('/farmer/products');
    }

    // Run validation
    const errors = validateProduct(req, { requireImage: true });
    if (errors.length > 0) {
        errors.forEach(err => req.flash('error', err));
        return res.redirect(`/farmer/edit-product/${req.params.id}`);
    }

    try {
        const { name, category, price, description, stock, unit } = req.body;

        let updatedData = {
            name: name.trim(),
            category: category.trim(),
            price: parseFloat(price),
            description: description ? description.trim() : undefined,
            unit: typeof unit === 'string' ? unit.trim() : unit
        };

        if (req.file) {
            updatedData.imagePath = req.file.path;
        }

        // Handle stock if provided
        if (stock !== undefined && stock !== '') {
            updatedData.stock = parseInt(stock, 10);
        }

        const updated = await Product.findOneAndUpdate(
            { _id: req.params.id, farmerId: req.session.userId },
            updatedData
        );

        if (!updated) {
            req.flash('error', 'Product not found or you do not have permission to edit it.');
            return res.redirect('/farmer/products');
        }

        req.flash('success', 'Product updated successfully!');
        res.redirect('/farmer/products');

    } catch (error) {
        console.error('Error updating product:', error);
        req.flash('error', 'Error saving your updates.');
        res.redirect(`/farmer/edit-product/${req.params.id}`);
    }
};

exports.postDeleteProduct = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') return res.redirect('/login');

    // Validate product ID
    if (!isValidObjectId(req.params.id)) {
        req.flash('error', 'Invalid product ID.');
        return res.redirect('/farmer/products');
    }

    try {
        const deleted = await Product.findOneAndDelete({ _id: req.params.id, farmerId: req.session.userId });
        if (!deleted) {
            req.flash('error', 'Product not found or you do not have permission to delete it.');
            return res.redirect('/farmer/products');
        }
        req.flash('success', 'Product successfully deleted from the marketplace.');
        res.redirect('/farmer/products');
    } catch (error) {
        console.error('Error deleting product:', error);
        req.flash('error', 'Could not delete the product.');
        res.redirect('/farmer/products');
    }
};

exports.getMyProducts = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') return res.redirect('/login');

    try {
        const myProducts = await Product.find({ farmerId: req.session.userId });
        res.render('farmer/my-products', { products: myProducts });
    } catch (error) {
        console.error('Error fetching products:', error);
        req.flash('error', 'Error loading your products.');
        res.redirect('/farmer/dashboard');
    }
};