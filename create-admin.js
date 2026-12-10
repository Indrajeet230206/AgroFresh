const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');
const bcrypt = require('bcrypt');
const saltRounds = 10;

if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI environment variable is required.');
    process.exit(1);
}

if (process.env.NODE_ENV !== 'production') {
    const dns = require('dns');
    dns.setServers(['1.1.1.1', '8.8.8.8']);
}

mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
        console.log('Connected to Database. Creating or updating Admin...');

        const adminEmail = typeof process.env.ADMIN_EMAIL === 'string'
            ? process.env.ADMIN_EMAIL.trim().toLowerCase()
            : '';
        const adminPassword = typeof process.env.ADMIN_PASSWORD === 'string'
            ? process.env.ADMIN_PASSWORD
            : '';

        if (!adminEmail || !adminPassword) {
            console.error('ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
            process.exit(1);
        }

        const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);

        await User.findOneAndUpdate(
            { email: adminEmail },
            {
                name: 'ADMIN',
                email: adminEmail,
                password: hashedPassword,
                role: 'admin'
            },
            { upsert: true, new: true }
        );

        console.log(`Admin account ready for ${adminEmail}`);
        await mongoose.disconnect();
        process.exit(0);
    })
    .catch(err => {
        console.error('Failed to create/update admin:', err);
        process.exit(1);
    });