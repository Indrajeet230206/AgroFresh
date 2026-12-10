const mongoose = require('mongoose');

const savedAddressSchema = new mongoose.Schema({
    label:   { type: String, trim: true, maxlength: 40, default: 'Home' },
    address: { type: String, trim: true, required: true, maxlength: 300 }
}, { _id: true });

const userSchema = new mongoose.Schema({
    name:           { type: String, required: true, trim: true },
    email:          { type: String, required: true, unique: true },
    password:       { type: String, required: true },
    phone:          { type: String, default: null },
    bio:            { type: String, default: '', trim: true, maxlength: 400 },
    farmLocation:   { type: String, default: '', trim: true, maxlength: 120 },
    savedAddresses: { type: [savedAddressSchema], default: [] },
    // The role decides what the user is allowed to do and see
    role: { type: String, enum: ['buyer', 'farmer', 'admin'], default: 'buyer' }
}, { timestamps: true });

// Cascade delete listings and reviews whenever a user/farmer is removed via Mongoose
const cleanupUserReferences = async (userIds) => {
    if (!userIds || userIds.length === 0) return;
    const Product = mongoose.models.Product || require('./Product');
    const Review = mongoose.models.Review || require('./Review');
    await Promise.all([
        Product.deleteMany({ farmerId: { $in: userIds } }),
        Review.deleteMany({
            $or: [
                { farmerId: { $in: userIds } },
                { buyerId: { $in: userIds } }
            ]
        })
    ]);
};

userSchema.pre('findOneAndDelete', async function () {
    const users = await this.model.find(this.getFilter()).select('_id').lean();
    await cleanupUserReferences(users.map(u => u._id));
});

userSchema.pre('deleteOne', { document: false, query: true }, async function () {
    const users = await this.model.find(this.getFilter()).select('_id').lean();
    await cleanupUserReferences(users.map(u => u._id));
});

userSchema.pre('deleteMany', async function () {
    const users = await this.model.find(this.getFilter()).select('_id').lean();
    await cleanupUserReferences(users.map(u => u._id));
});

userSchema.pre('deleteOne', { document: true, query: false }, async function () {
    await cleanupUserReferences([this._id]);
});

module.exports = mongoose.model('User', userSchema);