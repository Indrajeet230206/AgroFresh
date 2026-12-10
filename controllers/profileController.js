// Profile Controller
const mongoose = require('mongoose');
const User = require('../models/User');

exports.getEditProfile = async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);
        if (!user) {
            req.flash('error', 'Account not found. Please log in again.');
            return res.redirect('/login');
        }
        res.render('profile/edit-profile', { profileUser: user });
    } catch (error) {
        console.error('Edit Profile Load Error:', error);
        req.flash('error', 'Error loading your profile.');
        res.redirect('/');
    }
};

exports.postUpdateProfile = async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);
        if (!user) {
            req.flash('error', 'Account not found. Please log in again.');
            return res.redirect('/login');
        }

        const trimmedName = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        const trimmedPhone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
        const trimmedLocation = typeof req.body.farmLocation === 'string' ? req.body.farmLocation.trim() : '';
        const trimmedBio = typeof req.body.bio === 'string' ? req.body.bio.trim() : '';

        if (!trimmedName) {
            req.flash('error', 'Name is required.');
            return res.redirect('/profile');
        }
        if (user.role !== 'admin' && !trimmedPhone) {
            req.flash('error', 'Phone number is required.');
            return res.redirect('/profile');
        }
        if (trimmedLocation.length > 120) {
            req.flash('error', 'Farm location must not exceed 120 characters.');
            return res.redirect('/profile');
        }
        if (trimmedBio.length > 400) {
            req.flash('error', 'Bio must not exceed 400 characters.');
            return res.redirect('/profile');
        }

        user.name = trimmedName;
        user.phone = trimmedPhone || null;
        if (user.role === 'farmer') {
            user.farmLocation = trimmedLocation;
            user.bio = trimmedBio;
        }
        await user.save();

        req.session.name = user.name;
        req.flash('success', 'Profile updated successfully!');
        req.session.save(() => res.redirect('/profile'));
    } catch (error) {
        console.error('Update Profile Error:', error);
        req.flash('error', 'Could not update your profile.');
        res.redirect('/profile');
    }
};

exports.postAddAddress = async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);
        if (!user) {
            req.flash('error', 'Account not found. Please log in again.');
            return res.redirect('/login');
        }

        const label = typeof req.body.label === 'string' && req.body.label.trim()
            ? req.body.label.trim().slice(0, 40)
            : 'Home';
        const address = typeof req.body.address === 'string' ? req.body.address.trim() : '';

        if (!address) {
            req.flash('error', 'Please enter a delivery address.');
            return res.redirect('/profile');
        }
        if (address.length > 300) {
            req.flash('error', 'Address must not exceed 300 characters.');
            return res.redirect('/profile');
        }
        if (user.savedAddresses.length >= 5) {
            req.flash('error', 'You can save up to 5 delivery addresses.');
            return res.redirect('/profile');
        }

        user.savedAddresses.push({ label, address });
        await user.save();

        req.flash('success', 'Delivery address saved!');
        res.redirect('/profile');
    } catch (error) {
        console.error('Add Address Error:', error);
        req.flash('error', 'Could not save the delivery address.');
        res.redirect('/profile');
    }
};

exports.postDeleteAddress = async (req, res) => {
    try {
        const addressId = req.body.addressId;
        if (!mongoose.Types.ObjectId.isValid(addressId)) {
            req.flash('error', 'Invalid address.');
            return res.redirect('/profile');
        }

        await User.updateOne(
            { _id: req.session.userId },
            { $pull: { savedAddresses: { _id: addressId } } }
        );

        req.flash('success', 'Saved address removed.');
        res.redirect('/profile');
    } catch (error) {
        console.error('Delete Address Error:', error);
        req.flash('error', 'Could not remove the address.');
        res.redirect('/profile');
    }
};
