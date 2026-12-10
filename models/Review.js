const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    buyerId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating:   { type: Number, required: true, min: 1, max: 5 },
    comment:  { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true });

// One review per buyer per farmer (can be updated)
reviewSchema.index({ farmerId: 1, buyerId: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
