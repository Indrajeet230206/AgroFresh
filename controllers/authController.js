// Auth Controller
const User = require('../models/User');
const bcrypt = require('bcrypt');
const saltRounds = 10;

// Helper to remember referrer if internal and not an auth page
const saveReturnToFromReferer = (req) => {
    if (req.session.returnTo) return;
    const referer = req.get('Referrer');
    if (!referer) return;
    try {
        const refererUrl = new URL(referer);
        const currentHost = req.get('host');
        if (refererUrl.host === currentHost && !['/login', '/signup', '/register', '/logout'].includes(refererUrl.pathname)) {
            req.session.returnTo = refererUrl.pathname + refererUrl.search;
        }
    } catch (e) {
        // Ignore invalid URL
    }
};

exports.getLogin = (req, res) => {
    saveReturnToFromReferer(req);
    res.render('auth/login');
};

exports.getSignup = (req, res) => {
    saveReturnToFromReferer(req);
    res.render('auth/signup');
};

exports.postLogin = async (req, res) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const user = normalizedEmail ? await User.findOne({ email: normalizedEmail }) : null;

        if (user && typeof password === 'string' && password.length > 0) {
            const passwordMatch = await bcrypt.compare(password, user.password);
            if (passwordMatch) {
                const returnTo = req.session.returnTo;
                const existingCart = req.session.cart;

                return req.session.regenerate((regenErr) => {
                    if (regenErr) {
                        console.error('Session regenerate error:', regenErr);
                        req.flash('error', 'An error occurred during login.');
                        return res.redirect('/login');
                    }

                    req.session.userId = user._id;
                    req.session.role = user.role;
                    req.session.name = user.name;
                    if (Array.isArray(existingCart)) req.session.cart = existingCart;

                    req.flash('success', 'Welcome back, ' + user.name + '!');

                    // SMART REDIRECT: Go back to previous page OR go home
                    const redirectUrl = returnTo || '/';

                    let targetUrl = redirectUrl;
                    if (user.role === 'admin') targetUrl = '/admin/dashboard';
                    else if (user.role === 'farmer' && redirectUrl === '/') targetUrl = '/farmer/dashboard';

                    req.session.save((saveErr) => {
                        if (saveErr) console.error('Session save error:', saveErr);
                        res.redirect(targetUrl);
                    });
                });
            }
        }

        req.flash('error', 'Invalid email or password.');
        res.redirect('/login');
    } catch (error) {
        console.error('Login Error:', error);
        req.flash('error', 'An error occurred during login.');
        res.redirect('/login');
    }
};

exports.postSignup = async (req, res) => {
    try {
        const { name, email, password, phone } = req.body;
        let role = req.body.role;
        if (role !== 'buyer' && role !== 'farmer') {
            role = 'buyer';
        }

        const trimmedName = (name || '').trim();
        const normalizedEmail = (email || '').trim().toLowerCase();
        const trimmedPhone = (phone || '').trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!trimmedName) {
            req.flash('error', 'Please enter your name.');
            return res.redirect('/signup');
        }
        if (!emailRegex.test(normalizedEmail)) {
            req.flash('error', 'Please enter a valid email address.');
            return res.redirect('/signup');
        }
        if (!password || password.length < 8) {
            req.flash('error', 'Password must be at least 8 characters.');
            return res.redirect('/signup');
        }
        if (!trimmedPhone) {
            req.flash('error', 'Please enter a phone number.');
            return res.redirect('/signup');
        }

        // Hash the password
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        const newUser = new User({
            name: trimmedName,
            email: normalizedEmail,
            password: hashedPassword,
            role: role,
            phone: trimmedPhone
        });

        await newUser.save();

        // --- AUTO LOGIN MAGIC (regenerate session to prevent session fixation) ---
        const returnTo = req.session.returnTo;
        const existingCart = req.session.cart;

        req.session.regenerate((regenErr) => {
            if (regenErr) {
                console.error('Session regenerate error:', regenErr);
                req.flash('success', 'Account created! Please log in.');
                return res.redirect('/login');
            }

            req.session.userId = newUser._id;
            req.session.role = newUser.role;
            req.session.name = newUser.name;
            if (Array.isArray(existingCart)) req.session.cart = existingCart;

            req.flash('success', 'Account created successfully! You are now logged in.');
            const targetUrl = returnTo || (newUser.role === 'farmer' ? '/farmer/dashboard' : '/');

            req.session.save((saveErr) => {
                if (saveErr) console.error('Session save error:', saveErr);
                res.redirect(targetUrl);
            });
        });

    } catch (error) {
        console.error('Registration Error:', error);
        if (error.code === 11000) {
            req.flash('error', 'Email already in use');
        } else {
            req.flash('error', 'Error creating account. Please try again.');
        }
        res.redirect('/signup');
    }
};

exports.getLogout = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout Error:', err);
        }
        res.clearCookie('connect.sid');
        res.redirect('/');
    });
};