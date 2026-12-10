const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name:        { type: String, required: true },
    category:    { type: String, required: true }, // e.g., 'Vegetables', 'Fruits', 'Grains', 'Spices', 'Dairy', 'Pulses'
    price:       { type: Number, required: true },  // price per unit (kg / litre / piece)
    stock:       { type: Number, required: true, default: 100 }, // available quantity
    unit:        { type: String, enum: ['kg', 'g', 'litre', 'dozen', 'piece', 'bunch', 'quintal'], default: 'kg' },
    description: { type: String },
    imagePath:   { type: String }, // URL to the product image
    // Links the product to a specific farmer from the User collection
    farmerId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);