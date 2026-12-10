const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
    productId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    buyerId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
    farmerId:     { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
    quantity:     { type: Number,  required: true, default: 1 },
    unit:         { type: String, default: 'kg' },
    totalPrice:   { type: Number,  required: true },
    buyerAddress: { type: String,  required: true },
    buyerPhone:   { type: String, required: true},
    status: {
        type: String,
        enum: ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'],
        default: 'Pending'
    },
    orderDate: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Order', orderSchema);