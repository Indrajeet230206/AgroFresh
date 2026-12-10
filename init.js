const mongoose = require('mongoose');
require('dotenv').config();
const Product = require('./models/Product');
const User = require('./models/User');
const Order = require('./models/Order');
const Review = require('./models/Review');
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

const shouldReset = process.argv.includes('--reset');

mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
        console.log('Connected to MongoDB. Starting initialization...');

        // Hash a common password for test accounts
        const testUserPasswordHashed = await bcrypt.hash("password123", saltRounds);

        console.log("Connected to:", mongoose.connection.host);
        console.log("Database:", mongoose.connection.name);

        if (shouldReset) {
            console.log('Resetting test farmers, test buyer, and their products...');
            const testUsers = await User.find({
                email: { $regex: /@(testfarmer|testbuyer)\.com$/i }
            }).select('_id');
            const testUserIds = testUsers.map(u => u._id);
            if (testUserIds.length > 0) {
                await Review.deleteMany({
                    $or: [
                        { buyerId: { $in: testUserIds } },
                        { farmerId: { $in: testUserIds } }
                    ]
                });
                await Order.deleteMany({
                    $or: [
                        { buyerId: { $in: testUserIds } },
                        { farmerId: { $in: testUserIds } }
                    ]
                });
                await Product.deleteMany({ farmerId: { $in: testUserIds } });
                await User.deleteMany({ _id: { $in: testUserIds } });
            }
        }

        // ── FARMERS ─────────────────────────────────────────────────────────
        const newFarmers = [
            {
                name: "Ramesh (Sunrise Farms)",
                email: "ramesh@testfarmer.com",
                password: testUserPasswordHashed,
                role: "farmer",
                phone: "9876543210",
                farmLocation: "Nashik & Ratnagiri, Maharashtra",
                bio: "Third-generation family farm growing pesticide-free tomatoes, Ratnagiri Alphonso mangoes, and farm-fresh paneer."
            },
            {
                name: "Suresh (Green Valley)",
                email: "suresh@testfarmer.com",
                password: testUserPasswordHashed,
                role: "farmer",
                phone: "9845012367",
                farmLocation: "Shimla & Kullu Valley, Himachal Pradesh",
                bio: "Cool-climate orchard and vegetable growers focused on crisp apples, capsicum, and pure dairy milk."
            },
            {
                name: "Anita (Organic Roots)",
                email: "anita@testfarmer.com",
                password: testUserPasswordHashed,
                role: "farmer",
                phone: "9712304856",
                farmLocation: "Dehradun, Uttarakhand",
                bio: "Certified organic collective cultivating aromatic basmati rice, leafy greens, and traditional A2 desi ghee."
            },
            {
                name: "Priya (Hillside Harvest)",
                email: "priya@testfarmer.com",
                password: testUserPasswordHashed,
                role: "farmer",
                phone: "9632587410",
                farmLocation: "Satara, Maharashtra",
                bio: "Smallholder women-led farm cultivating fresh vegetables, millets, coriander, and cultured farm curd."
            },
            {
                name: "Vijay (Golden Fields)",
                email: "vijay@testfarmer.com",
                password: testUserPasswordHashed,
                role: "farmer",
                phone: "9581234760",
                farmLocation: "Indore, Madhya Pradesh",
                bio: "Direct-to-buyer grain, pulse, and spice farm specializing in stone-ground atta, toor dal, and jeera."
            },
            {
                name: "Meena (River Plain Co-op)",
                email: "meena@testfarmer.com",
                password: testUserPasswordHashed,
                role: "farmer",
                phone: "9460123785",
                farmLocation: "Erode & Salem, Tamil Nadu",
                bio: "Farmer co-operative along the Cauvery basin supplying fresh produce, whole spices, and Kabuli chana."
            },
            {
                name: "Harish (Western Agrarians)",
                email: "harish@testfarmer.com",
                password: testUserPasswordHashed,
                role: "farmer",
                phone: "9321045678",
                farmLocation: "Coorg (Kodagu), Karnataka",
                bio: "Highland spice and grain growers producing aromatic green cardamom, brown rice, and red lentils."
            }
        ];

        const f = [];
        for (const farmerData of newFarmers) {
            const farmer = await User.findOneAndUpdate(
                { email: farmerData.email },
                { $setOnInsert: farmerData },
                { upsert: true, new: true }
            );
            let farmerChanged = false;
            if (!farmer.farmLocation && farmerData.farmLocation) {
                farmer.farmLocation = farmerData.farmLocation;
                farmerChanged = true;
            }
            if (!farmer.bio && farmerData.bio) {
                farmer.bio = farmerData.bio;
                farmerChanged = true;
            }
            if (farmerChanged) await farmer.save();
            f.push(farmer);
        }
        console.log(`Ensured ${f.length} test farmers.`);

        // ── SAMPLE BUYER ────────────────────────────────────────────────────
        const sampleBuyer = await User.findOneAndUpdate(
            { email: "buyer@testbuyer.com" },
            {
                $setOnInsert: {
                    name: "Asha (Sample Buyer)",
                    email: "buyer@testbuyer.com",
                    password: testUserPasswordHashed,
                    role: "buyer",
                    phone: "9876501234",
                    savedAddresses: [
                        { label: "Home", address: "42 Green Park Road, Pune, Maharashtra 411001" },
                        { label: "Office", address: "Tower B, Tech Park, Baner Road, Pune 411045" }
                    ]
                }
            },
            { upsert: true, new: true }
        );
        if (!sampleBuyer.savedAddresses || sampleBuyer.savedAddresses.length === 0) {
            sampleBuyer.savedAddresses = [
                { label: "Home", address: "42 Green Park Road, Pune, Maharashtra 411001" },
                { label: "Office", address: "Tower B, Tech Park, Baner Road, Pune 411045" }
            ];
            await sampleBuyer.save();
        }
        console.log('Ensured sample buyer (buyer@testbuyer.com).');

        // ── PRODUCTS ─────────────────────────────────────────────────────────
        // Real produce photographs from Wikimedia Commons (Special:FilePath)
        const sampleProducts = [

            // ── VEGETABLES ──────────────────────────────────────────────────
            {
                name: "Organic Red Tomatoes",
                category: "Vegetables",
                price: 40,
                unit: "kg",
                stock: 200,
                description: "Freshly picked, farm-grown red tomatoes perfect for daily cooking.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Fresh_tomatoes.jpg?width=600",
                farmerId: f[0]._id
            },
            {
                name: "Fresh Spinach",
                category: "Vegetables",
                price: 30,
                unit: "bunch",
                stock: 150,
                description: "Tender dark-green spinach leaves rich in iron and vitamins.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Spinach_leaves.jpg?width=600",
                farmerId: f[2]._id
            },
            {
                name: "Crispy Carrots",
                category: "Vegetables",
                price: 35,
                unit: "kg",
                stock: 180,
                description: "Sweet and crunchy carrots harvested fresh from the field.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Fresh_orange_carrots.jpg?width=600",
                farmerId: f[3]._id
            },
            {
                name: "Green Capsicum",
                category: "Vegetables",
                price: 50,
                unit: "kg",
                stock: 120,
                description: "Firm and fresh green bell peppers ideal for stir-fries and salads.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Starr-070730-7876-Capsicum_annuum-green_bell_pepper-Foodland_Pukalani-Maui_(24797127391).jpg?width=600",
                farmerId: f[1]._id
            },
            {
                name: "Purple Brinjal",
                category: "Vegetables",
                price: 28,
                unit: "kg",
                stock: 160,
                description: "Glossy purple brinjals grown without pesticides.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/An_Indian_Purple_Eggplant_(Brinjal).jpg?width=600",
                farmerId: f[4]._id
            },
            {
                name: "White Onions",
                category: "Vegetables",
                price: 25,
                unit: "kg",
                stock: 300,
                description: "Freshly harvested white onions, pungent and full of flavour.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/White_Onions.jpg?width=600",
                farmerId: f[5]._id
            },
            {
                name: "Fresh Cauliflower",
                category: "Vegetables",
                price: 45,
                unit: "piece",
                stock: 100,
                description: "Compact, white cauliflower heads straight from the farm.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Cauliflower.JPG?width=600",
                farmerId: f[6]._id
            },
            {
                name: "Bottle Gourd (Lauki)",
                category: "Vegetables",
                price: 22,
                unit: "piece",
                stock: 140,
                description: "Light and nutritious lauki, ideal for everyday curries and soups.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Lagenaria_siceraria_-_different_bottle_gourds.jpg?width=600",
                farmerId: f[0]._id
            },
            {
                name: "Bitter Gourd (Karela)",
                category: "Vegetables",
                price: 32,
                unit: "kg",
                stock: 90,
                description: "Fresh karela known for blood-sugar regulation and digestive benefits.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Bitter_gourd_(Momordica_charantia).jpg?width=600",
                farmerId: f[1]._id
            },
            {
                name: "Green Peas (Matar)",
                category: "Vegetables",
                price: 60,
                unit: "kg",
                stock: 110,
                description: "Sweet and tender green peas freshly shelled from the pod.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Peas_in_pods_-_Studio.jpg?width=600",
                farmerId: f[3]._id
            },
            {
                name: "Lady Finger (Bhindi)",
                category: "Vegetables",
                price: 38,
                unit: "kg",
                stock: 130,
                description: "Tender young okra pods, perfect for sabzi or kurkuri bhindi.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Okra_(Abelmoschus_esculentus)_in_a_Bowl.jpg?width=600",
                farmerId: f[4]._id
            },
            {
                name: "Red Radish (Mooli)",
                category: "Vegetables",
                price: 20,
                unit: "bunch",
                stock: 170,
                description: "Crispy radishes with a mild peppery bite, great raw or pickled.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Red_Radish.JPG?width=600",
                farmerId: f[5]._id
            },

            // ── FRUITS ──────────────────────────────────────────────────────
            {
                name: "Farm Fresh Apples",
                category: "Fruits",
                price: 120,
                unit: "kg",
                stock: 100,
                description: "Crisp and sweet apples harvested directly from the orchard.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Red_Apple.jpg?width=600",
                farmerId: f[1]._id
            },
            {
                name: "Ripe Alphonso Mangoes",
                category: "Fruits",
                price: 350,
                unit: "dozen",
                stock: 60,
                description: "The king of mangoes — naturally ripened Alphonso from Ratnagiri.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Alphonso_mangoes.JPG?width=600",
                farmerId: f[0]._id
            },
            {
                name: "Sweet Bananas",
                category: "Fruits",
                price: 60,
                unit: "dozen",
                stock: 200,
                description: "Robusta bananas organically grown and naturally ripened.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Bananas.jpg?width=600",
                farmerId: f[3]._id
            },
            {
                name: "Juicy Pomegranates",
                category: "Fruits",
                price: 180,
                unit: "kg",
                stock: 80,
                description: "Ruby-red pomegranates bursting with antioxidant-rich seeds.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Pomegranate_fruit_-_whole_and_piece_with_arils.jpg?width=600",
                farmerId: f[4]._id
            },
            {
                name: "Fresh Papaya",
                category: "Fruits",
                price: 70,
                unit: "piece",
                stock: 90,
                description: "Soft and sweet papaya, rich in digestive enzymes.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Carica_papaya_corte.jpg?width=600",
                farmerId: f[2]._id
            },
            {
                name: "Indian Guava",
                category: "Fruits",
                price: 50,
                unit: "kg",
                stock: 120,
                description: "Crunchy and mildly sweet guavas packed with Vitamin C.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Guava_pink_fruit.jpg?width=600",
                farmerId: f[5]._id
            },
            {
                name: "Watermelon",
                category: "Fruits",
                price: 30,
                unit: "piece",
                stock: 0,
                description: "Juicy, sun-grown watermelons perfect for the summer heat.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Sliced_Watermelon.jpg?width=600",
                farmerId: f[6]._id
            },
            {
                name: "Chikoo (Sapodilla)",
                category: "Fruits",
                price: 80,
                unit: "kg",
                stock: 70,
                description: "Honey-sweet chikoo with a grainy caramel-like texture.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Manilkara_zapota_(5593105996).jpg?width=600",
                farmerId: f[2]._id
            },
            {
                name: "Sweet Limes (Mosambi)",
                category: "Fruits",
                price: 55,
                unit: "kg",
                stock: 100,
                description: "Refreshing mosambi ideal for fresh juice and hydration.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Moushumi_or_mushumbi_lebu_(Citrus_limetta,_a_sweet_lemon).jpg?width=600",
                farmerId: f[0]._id
            },

            // ── GRAINS ──────────────────────────────────────────────────────
            {
                name: "Premium Basmati Rice",
                category: "Grains",
                price: 85,
                unit: "kg",
                stock: 250,
                description: "Long-grain aromatic basmati rice aged to perfection.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Basmati_Rice_India,_raw.jpg?width=600",
                farmerId: f[2]._id
            },
            {
                name: "Organic Wheat Flour (Atta)",
                category: "Grains",
                price: 55,
                unit: "kg",
                stock: 300,
                description: "Stone-ground whole wheat flour, perfect for rotis and parathas.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Atta_flour.jpg?width=600",
                farmerId: f[4]._id
            },
            {
                name: "Sorghum (Jowar)",
                category: "Grains",
                price: 45,
                unit: "kg",
                stock: 200,
                description: "Gluten-free jowar grain, nutrient-dense and ideal for bhakri.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/A_plate_of_sorghum_grain.jpg?width=600",
                farmerId: f[3]._id
            },
            {
                name: "Pearl Millet (Bajra)",
                category: "Grains",
                price: 40,
                unit: "kg",
                stock: 220,
                description: "High-energy bajra grains, great for winter flatbreads.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Pearl_millet.JPG?width=600",
                farmerId: f[0]._id
            },
            {
                name: "Brown Rice",
                category: "Grains",
                price: 95,
                unit: "kg",
                stock: 180,
                description: "Whole grain brown rice retaining bran and germ for full nutrition.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Brown_rice.jpg?width=600",
                farmerId: f[6]._id
            },
            {
                name: "Finger Millet (Ragi)",
                category: "Grains",
                price: 65,
                unit: "kg",
                stock: 160,
                description: "Calcium-rich ragi flour excellent for rotis, porridge, and ladoos.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Eleusine_coracana-1-sitheri_hill-dharmapuri-India.jpg?width=600",
                farmerId: f[1]._id
            },

            // ── SPICES ──────────────────────────────────────────────────────
            {
                name: "Pure Turmeric Powder",
                category: "Spices",
                price: 250,
                unit: "kg",
                stock: 80,
                description: "High-curcumin golden turmeric powder with rich aroma and health benefits.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Turmeric_Root_and_Turmeric_Powder.jpg?width=600",
                farmerId: f[0]._id
            },
            {
                name: "Red Chilli Powder",
                category: "Spices",
                price: 200,
                unit: "kg",
                stock: 90,
                description: "Vibrant red chilli powder made from sun-dried Kashmiri chillies.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Redchilipepperpowder.JPG?width=600",
                farmerId: f[1]._id
            },
            {
                name: "Coriander Seeds",
                category: "Spices",
                price: 90,
                unit: "kg",
                stock: 120,
                description: "Whole coriander seeds with a warm, citrusy aroma.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Coriander_Seeds.jpg?width=600",
                farmerId: f[3]._id
            },
            {
                name: "Cumin Seeds (Jeera)",
                category: "Spices",
                price: 150,
                unit: "kg",
                stock: 100,
                description: "Premium-quality jeera with intense flavour, ideal for tempering.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Cumin_Seeds.jpg?width=600",
                farmerId: f[4]._id
            },
            {
                name: "Black Pepper Whole",
                category: "Spices",
                price: 320,
                unit: "kg",
                stock: 60,
                description: "Bold, pungent whole black peppercorns freshly dried.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Black_Peppercorns.jpg?width=600",
                farmerId: f[5]._id
            },
            {
                name: "Cardamom (Elaichi)",
                category: "Spices",
                price: 480,
                unit: "kg",
                stock: 3,
                description: "Fragrant green cardamom pods grown in high-altitude farms.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Green_Cardamom_Pods.jpg?width=600",
                farmerId: f[6]._id
            },
            {
                name: "Mustard Seeds (Rai)",
                category: "Spices",
                price: 70,
                unit: "kg",
                stock: 140,
                description: "Small black mustard seeds essential for tempering South Indian dishes.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Black_mustard_seeds.jpg?width=600",
                farmerId: f[2]._id
            },
            {
                name: "Dry Ginger Powder (Saunth)",
                category: "Spices",
                price: 180,
                unit: "kg",
                stock: 75,
                description: "Sun-dried ginger ground to a fine powder, warming and aromatic.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Dry_Ginger_1.jpg?width=600",
                farmerId: f[3]._id
            },

            // ── DAIRY ────────────────────────────────────────────────────────
            {
                name: "Fresh Cow Milk",
                category: "Dairy",
                price: 60,
                unit: "litre",
                stock: 100,
                description: "Unadulterated fresh cow milk delivered directly from the dairy farm.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Milk-bottle.jpg?width=600",
                farmerId: f[1]._id
            },
            {
                name: "Pure Desi Ghee",
                category: "Dairy",
                price: 650,
                unit: "litre",
                stock: 40,
                description: "Hand-churned A2 desi ghee from cultured butter of grass-fed cows.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Desi_ghee.JPG?width=600",
                farmerId: f[2]._id
            },
            {
                name: "Homemade Paneer",
                category: "Dairy",
                price: 280,
                unit: "kg",
                stock: 60,
                description: "Soft fresh cottage cheese made from full-cream farm milk.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Homemade_Paneer_cottage_cheese_cut_into_cubes.JPG?width=600",
                farmerId: f[0]._id
            },
            {
                name: "Natural Curd (Dahi)",
                category: "Dairy",
                price: 70,
                unit: "kg",
                stock: 80,
                description: "Thick creamy curd set from fresh cow milk with live cultures.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Curd_in_a_traditional_Manipuri_earthen_pot.JPG?width=600",
                farmerId: f[3]._id
            },
            {
                name: "Salted White Butter",
                category: "Dairy",
                price: 160,
                unit: "kg",
                stock: 55,
                description: "Traditional white butter churned fresh from cultured cream.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Desi_makhan.jpg?width=600",
                farmerId: f[5]._id
            },
            {
                name: "Buttermilk (Chaas)",
                category: "Dairy",
                price: 30,
                unit: "litre",
                stock: 120,
                description: "Cooling spiced buttermilk, perfect for summer and digestion.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Masala_chaas.JPG?width=600",
                farmerId: f[4]._id
            },

            // ── PULSES ──────────────────────────────────────────────────────
            {
                name: "Organic Toor Dal",
                category: "Pulses",
                price: 130,
                unit: "kg",
                stock: 200,
                description: "Split pigeon peas grown without chemicals — staple for everyday dal.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Split_pigeon_peas.jpg?width=600",
                farmerId: f[4]._id
            },
            {
                name: "Green Moong Dal",
                category: "Pulses",
                price: 110,
                unit: "kg",
                stock: 180,
                description: "Whole green moong beans, packed with protein and easy to digest.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Green_Moong_Dal.jpg?width=600",
                farmerId: f[2]._id
            },
            {
                name: "Black Chana (Kala Chana)",
                category: "Pulses",
                price: 95,
                unit: "kg",
                stock: 160,
                description: "Desi black chickpeas, high in fibre, perfect for chaat and curries.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Chickpea_in_black_colour.jpg?width=600",
                farmerId: f[1]._id
            },
            {
                name: "Masoor Dal (Red Lentils)",
                category: "Pulses",
                price: 100,
                unit: "kg",
                stock: 190,
                description: "Split red lentils that cook quickly and make a silky dal.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Masoor_dal.JPG?width=600",
                farmerId: f[6]._id
            },
            {
                name: "Kabuli Chana",
                category: "Pulses",
                price: 115,
                unit: "kg",
                stock: 150,
                description: "Large white chickpeas ideal for chole, hummus, and salads.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Chickpeas_(49683603473).jpg?width=600",
                farmerId: f[5]._id
            },
            {
                name: "Urad Dal (Black Gram)",
                category: "Pulses",
                price: 120,
                unit: "kg",
                stock: 140,
                description: "Split black gram, the base for creamy dal makhani and idli batter.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Black_gram.jpg?width=600",
                farmerId: f[0]._id
            },
            {
                name: "Chana Dal",
                category: "Pulses",
                price: 105,
                unit: "kg",
                stock: 170,
                description: "Split Bengal gram with a nutty flavour, great for dal and vada.",
                imagePath: "https://commons.wikimedia.org/wiki/Special:FilePath/Chana_dal_cropped.jpg?width=600",
                farmerId: f[3]._id
            }
        ];

        console.log('Syncing sample products...');
        let insertedCount = 0;
        let updatedCount = 0;
        const seededProducts = [];
        for (const item of sampleProducts) {
            let existing = await Product.findOne({ name: item.name, farmerId: item.farmerId });
            if (!existing) {
                existing = await Product.create(item);
                insertedCount++;
            } else {
                let changed = false;
                if (existing.unit !== item.unit) {
                    existing.unit = item.unit;
                    changed = true;
                }
                if (existing.imagePath !== item.imagePath && (!existing.imagePath || existing.imagePath.includes('picsum.photos') || existing.imagePath.startsWith('/images/products/'))) {
                    existing.imagePath = item.imagePath;
                    changed = true;
                }
                if (changed) {
                    await existing.save();
                    updatedCount++;
                }
            }
            seededProducts.push(existing);
        }

        // ── SAMPLE ORDERS (only seed if no orders exist yet) ────────────────
        let seededOrderCount = 0;
        const existingOrderCount = await Order.countDocuments();
        if (existingOrderCount === 0 && seededProducts.length > 0) {
            const byName = (name) => seededProducts.find(p => p.name === name);
            const tomatoes = byName("Organic Red Tomatoes");
            const spinach  = byName("Fresh Spinach");
            const mangoes  = byName("Ripe Alphonso Mangoes");
            const milk     = byName("Fresh Cow Milk");
            const toorDal  = byName("Organic Toor Dal");

            const sampleOrders = [];
            if (tomatoes) {
                sampleOrders.push({
                    productId: tomatoes._id,
                    buyerId: sampleBuyer._id,
                    farmerId: tomatoes.farmerId,
                    quantity: 3,
                    unit: tomatoes.unit,
                    totalPrice: tomatoes.price * 3,
                    buyerAddress: "42 Green Park Road, Pune, Maharashtra 411001",
                    buyerPhone: sampleBuyer.phone,
                    status: "Delivered",
                    orderDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)
                });
            }
            if (spinach) {
                sampleOrders.push({
                    productId: spinach._id,
                    buyerId: sampleBuyer._id,
                    farmerId: spinach.farmerId,
                    quantity: 2,
                    unit: spinach.unit,
                    totalPrice: spinach.price * 2,
                    buyerAddress: "42 Green Park Road, Pune, Maharashtra 411001",
                    buyerPhone: sampleBuyer.phone,
                    status: "Delivered",
                    orderDate: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
                });
            }
            if (mangoes) {
                sampleOrders.push({
                    productId: mangoes._id,
                    buyerId: sampleBuyer._id,
                    farmerId: mangoes.farmerId,
                    quantity: 2,
                    unit: mangoes.unit,
                    totalPrice: mangoes.price * 2,
                    buyerAddress: "42 Green Park Road, Pune, Maharashtra 411001",
                    buyerPhone: sampleBuyer.phone,
                    status: "Confirmed",
                    orderDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
                });
            }
            if (milk) {
                sampleOrders.push({
                    productId: milk._id,
                    buyerId: f[0]._id, // Farmer buying from another farmer
                    farmerId: milk.farmerId,
                    quantity: 5,
                    unit: milk.unit,
                    totalPrice: milk.price * 5,
                    buyerAddress: "Sunrise Farms, Plot 7, Nashik Highway",
                    buyerPhone: f[0].phone,
                    status: "Shipped",
                    orderDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
                });
            }
            if (toorDal) {
                sampleOrders.push({
                    productId: toorDal._id,
                    buyerId: sampleBuyer._id,
                    farmerId: toorDal.farmerId,
                    quantity: 4,
                    unit: toorDal.unit,
                    totalPrice: toorDal.price * 4,
                    buyerAddress: "42 Green Park Road, Pune, Maharashtra 411001",
                    buyerPhone: sampleBuyer.phone,
                    status: "Pending",
                    orderDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)
                });
            }

            if (sampleOrders.length > 0) {
                await Order.insertMany(sampleOrders);
                seededOrderCount = sampleOrders.length;
            }
        }

        // ── SAMPLE FARMER REVIEWS (only seed if no reviews exist yet) ───────
        let seededReviewCount = 0;
        const existingReviewCount = await Review.countDocuments();
        if (existingReviewCount === 0) {
            const sampleReviews = [
                {
                    farmerId: f[0]._id,
                    buyerId: sampleBuyer._id,
                    rating: 5,
                    comment: "Super fresh organic tomatoes! Arrived well-packed and lasted a full week."
                },
                {
                    farmerId: f[2]._id,
                    buyerId: sampleBuyer._id,
                    rating: 5,
                    comment: "Crisp green spinach and very responsive farmer. Will definitely order again."
                },
                {
                    farmerId: f[4]._id,
                    buyerId: f[0]._id,
                    rating: 4,
                    comment: "Clean, unpolished toor dal with consistent quality across batches."
                }
            ];
            await Review.insertMany(sampleReviews);
            seededReviewCount = sampleReviews.length;
        }

        console.log("Products:", await Product.countDocuments());
        console.log("Users:", await User.countDocuments());
        console.log("Orders:", await Order.countDocuments());
        console.log("Reviews:", await Review.countDocuments());

        console.log(`\n✅ Done! Inserted ${insertedCount} new products, updated ${updatedCount} existing products, seeded ${seededOrderCount} orders & ${seededReviewCount} reviews across ${f.length} farmers + 1 buyer.`);
        process.exit();
    })
    .catch(err => {
        console.error('Database connection error:', err);
        process.exit(1);
    });