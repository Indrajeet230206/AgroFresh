// Authentication Middleware

exports.ensureAuthenticated = (req, res, next) => {
    if (req.session.userId) {
        return next();
    }
    // Remember the page the user was trying to access
    if (req.originalUrl && req.method === 'GET') {
        req.session.returnTo = req.originalUrl;
    }
    req.flash('error', 'Please log in to view that resource');
    res.redirect('/login');
};

exports.ensureFarmer = (req, res, next) => {
    if (req.session.userId && req.session.role === 'farmer') {
        return next();
    }
    req.flash('error', 'Access denied. Farmer role required.');
    res.redirect('/');
};

exports.ensureBuyer = (req, res, next) => {
    if (req.session.userId && req.session.role === 'buyer') {
        return next();
    }
    req.flash('error', 'Access denied. Buyer role required.');
    res.redirect('/');
};

exports.ensureAdmin = (req, res, next) => {
    if (req.session.userId && req.session.role === 'admin') {
        return next();
    }
    req.flash('error', 'Access denied. Admin role required.');
    res.redirect('/');
};