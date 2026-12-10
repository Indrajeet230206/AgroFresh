const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');
const bcrypt = require('bcrypt');
const saltRounds = 10;

mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
        console.log('Connected to Database. Creating Admin...');

        const adminEmail = process.env.ADMIN_EMAIL;
        const adminPassword = process.env.ADMIN_PASSWORD;

        if (!adminEmail || !adminPassword) {
            console.error('ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
            process.exit(1);
        }

        // Hash the password
        const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);

        const adminUser = new User({
            name: "ADMIN",
            email: adminEmail,
            password: hashedPassword,
            role: "admin"
        });

        await adminUser.save();
        console.log('✅ Admin account created successfully!');
        process.exit();
    })
    .catch(err => console.error(err));