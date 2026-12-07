const User = require("../models/User");
const Customer = require("../models/Customer");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Review = require("../models/Review");
const Score = require("../models/Score");

const DEMO_PASSWORD = "TradeTrustDemo!2026";

const STORES = [
  {
    key: "gadget-galaxy",
    name: "Gadget Galaxy",
    email: "gadget@tradetrust.example",
    city: "Bengaluru",
    description: "Phones and useful tech, selected for everyday reliability.",
    rules: { minScorePayLater: 68, minScoreInstallment: 42, autoAcceptAboveScore: 82, requireDepositBelowScore: 58, maxOrderValueForBNPL: 60000 },
  },
  {
    key: "urban-weave",
    name: "Urban Weave",
    email: "urban@tradetrust.example",
    city: "Jaipur",
    description: "Comfortable Indian and contemporary clothing for workdays and weekends.",
    rules: { minScorePayLater: 62, minScoreInstallment: 38, autoAcceptAboveScore: 78, requireDepositBelowScore: 52, maxOrderValueForBNPL: 15000 },
  },
  {
    key: "homenest",
    name: "HomeNest",
    email: "homenest@tradetrust.example",
    city: "Pune",
    description: "Practical kitchen and home essentials chosen for daily use.",
    rules: { minScorePayLater: 70, minScoreInstallment: 45, autoAcceptAboveScore: 85, requireDepositBelowScore: 60, maxOrderValueForBNPL: 25000 },
  },
  {
    key: "pageturner-books",
    name: "PageTurner Books",
    email: "books@tradetrust.example",
    city: "Kolkata",
    description: "Books, study material and stationery for curious readers and students.",
    rules: { minScorePayLater: 55, minScoreInstallment: 35, autoAcceptAboveScore: 75, requireDepositBelowScore: 48, maxOrderValueForBNPL: 10000 },
  },
];

const CATALOG = [
  ["prod-elec-1", "OnePlus Nord CE 3 Lite 5G", 19999, "Electronics", "Gadget Galaxy", "A 5G handset with a 120 Hz display, 108 MP main camera and 5000 mAh battery for daily work and entertainment.", ["8 GB RAM", "128 GB storage", "120 Hz LCD", "5000 mAh battery"]],
  ["prod-elec-2", "Samsung Galaxy M34 5G", 17999, "Electronics", "Gadget Galaxy", "A 5G phone with a Super AMOLED display and a large battery for long commutes and streaming.", ["6 GB RAM", "128 GB storage", "6.5-inch Super AMOLED", "6000 mAh battery"]],
  ["prod-elec-3", "Realme 11 Pro+ 5G", 25999, "Electronics", "Gadget Galaxy", "A portrait-focused 5G phone with a 200 MP main camera and curved AMOLED display.", ["8 GB RAM", "256 GB storage", "200 MP main camera", "120 Hz AMOLED"]],
  ["prod-elec-4", "Mi 11X Pro 5G", 31999, "Electronics", "Gadget Galaxy", "A Snapdragon-powered phone with a 120 Hz AMOLED screen for responsive apps and smooth video.", ["8 GB RAM", "128 GB storage", "Snapdragon 888", "120 Hz AMOLED"]],
  ["prod-elec-5", "Vivo V29 Pro 5G", 36999, "Electronics", "Gadget Galaxy", "A slim 5G smartphone with optical image stabilisation and an AMOLED display.", ["8 GB RAM", "256 GB storage", "50 MP OIS camera", "120 Hz AMOLED"]],
  ["prod-elec-6", "Nothing Phone (2)", 44999, "Electronics", "Gadget Galaxy", "A clean-interface smartphone with Glyph lighting, a 120 Hz OLED screen and wireless charging.", ["12 GB RAM", "256 GB storage", "LTPO OLED", "4700 mAh battery"]],
  ["prod-fash-1", "Fabindia Cotton Kurta Set", 2499, "Fashion", "Urban Weave", "A breathable cotton kurta set with an easy straight cut for warm days and family gatherings.", ["Fabric: cotton", "Fit: regular", "Care: gentle wash"]],
  ["prod-fash-2", "Allen Solly Casual Shirt", 1599, "Fashion", "Urban Weave", "A cotton-rich casual shirt with a button front, shaped for an everyday smart-casual fit.", ["Fabric: cotton blend", "Fit: regular", "Sleeve: full"]],
  ["prod-fash-3", "Biba Anarkali Suit", 3999, "Fashion", "Urban Weave", "A printed Anarkali suit with a flowing silhouette for festive evenings and family occasions.", ["Set includes: kurta, bottom, dupatta", "Fabric: rayon blend", "Fit: flared"]],
  ["prod-fash-4", "Levis 511 Slim Fit Jeans", 2999, "Fashion", "Urban Weave", "Slim-fit denim with a mid rise and five-pocket construction for everyday wear.", ["Fit: slim", "Rise: mid", "Closure: button and zip"]],
  ["prod-fash-5", "W for Woman Ethnic Top", 1299, "Fashion", "Urban Weave", "A printed ethnic top with a relaxed shape that pairs with simple trousers or denim.", ["Fabric: viscose blend", "Fit: relaxed", "Care: machine wash"]],
  ["prod-fash-6", "Peter England Formal Blazer", 4499, "Fashion", "Urban Weave", "A tailored two-button blazer for interviews, celebrations and smart office dressing.", ["Fit: tailored", "Closure: two button", "Care: dry clean"]],
  ["prod-home-1", "Prestige Iris Plus Mixer Grinder", 3899, "Home & Kitchen", "HomeNest", "A 750 W mixer grinder with three jars for chutneys, batters and everyday spice grinding.", ["Power: 750 W", "Jars: 3", "Motor warranty: 2 years"]],
  ["prod-home-2", "Butterfly Premium Gas Stove", 4299, "Home & Kitchen", "HomeNest", "A four-burner glass-top gas stove with individual pan supports for a busy family kitchen.", ["Burners: 4", "Top: toughened glass", "Fuel: LPG"]],
  ["prod-home-3", "Cello Opalware Dinner Set 27 Pcs", 2199, "Home & Kitchen", "HomeNest", "A 27-piece opalware dinner set for weekday meals and serving guests.", ["Pieces: 27", "Material: opal glass", "Microwave safe: yes"]],
  ["prod-home-4", "Havells Instanio Water Heater", 6999, "Home & Kitchen", "HomeNest", "A 3 litre instant water heater with a copper heating element for quick hot water.", ["Capacity: 3 L", "Power: 3000 W", "Warranty: 5 years on tank"]],
  ["prod-home-5", "Nilkamal Centre Table", 3499, "Home & Kitchen", "HomeNest", "A compact centre table with a clean profile for living-room essentials and tea.", ["Material: engineered wood", "Assembly: required", "Finish: walnut"]],
  ["prod-home-6", "Wonderchef Granite Cookware Set", 4899, "Home & Kitchen", "HomeNest", "A non-stick granite-finish cookware set for everyday stovetop meals.", ["Pieces: 5", "Coating: granite non-stick", "Compatible: gas stove"]],
  ["prod-book-1", "The Psychology of Money - Hindi", 299, "Books & Stationery", "PageTurner Books", "A Hindi edition of Morgan Housel's essays on behaviour, patience and personal finance.", ["Language: Hindi", "Format: paperback", "Pages: 256"]],
  ["prod-book-2", "NCERT Complete Set Class 12", 1899, "Books & Stationery", "PageTurner Books", "A subject-wise Class 12 NCERT textbook collection for revision and exam preparation.", ["Class: 12", "Board: CBSE/NCERT", "Format: paperback set"]],
  ["prod-book-3", "Parker Jotter Ballpoint Pen Set", 899, "Books & Stationery", "PageTurner Books", "A pair of stainless-steel Jotter ballpoint pens with replaceable blue ink refills.", ["Material: stainless steel", "Ink: blue", "Pack: 2 pens"]],
  ["prod-book-4", "Classmate Pulse Notebook Bundle", 549, "Books & Stationery", "PageTurner Books", "A ruled notebook bundle for class notes, project drafts and daily lists.", ["Paper: ruled", "Binding: soft cover", "Pack: 6 notebooks"]],
  ["prod-book-5", "Chetan Bhagat Bundle (5 Books)", 999, "Books & Stationery", "PageTurner Books", "Five popular Chetan Bhagat novels grouped into one paperback reading bundle.", ["Books: 5", "Format: paperback", "Language: English"]],
  ["prod-book-6", "HP OfficeJet A4 Printer Paper", 399, "Books & Stationery", "PageTurner Books", "A 500-sheet ream of 75 GSM A4 paper for home-office printing and assignments.", ["Size: A4", "Weight: 75 GSM", "Sheets: 500"]],
  ["prod-sport-1", "Nivia Storm Football Size 5", 899, "Sports & Fitness", "Urban Weave", "A machine-stitched size 5 football for passing drills, casual matches and weekend play.", ["Size: 5", "Construction: machine stitched", "Use: recreational"]],
  ["prod-sport-2", "Decathlon Domyos Yoga Mat 8mm", 1299, "Sports & Fitness", "Urban Weave", "An 8 mm cushioned mat for home stretches, mobility sessions and regular yoga practice.", ["Thickness: 8 mm", "Use: indoor", "Carry strap: included"]],
  ["prod-sport-3", "Cosco Cricket Bat Kashmir Willow", 2499, "Sports & Fitness", "Urban Weave", "A Kashmir willow cricket bat for backyard practice and friendly matches.", ["Willow: Kashmir", "Handle: cane", "Use: tennis ball"]],
  ["prod-sport-4", "Boldfit Adjustable Dumbbells 10kg", 1899, "Sports & Fitness", "Urban Weave", "A compact adjustable dumbbell set for home strength sessions and limited spaces.", ["Maximum load: 10 kg", "Plates: adjustable", "Use: home training"]],
  ["prod-sport-5", "Yonex Mavis 350 Shuttlecock", 849, "Sports & Fitness", "Urban Weave", "A tube of nylon shuttlecocks built for consistent practice rallies and club sessions.", ["Material: nylon", "Pack: 6", "Speed: medium"]],
  ["prod-sport-6", "Nike Revolution 6 Running Shoes", 3995, "Sports & Fitness", "Urban Weave", "A lightweight road-running shoe with a soft foam midsole for daily training and walks.", ["Upper: mesh", "Midsole: foam", "Use: road running"]],
  ["prod-beauty-1", "Lakme Absolute Makeup Kit", 2499, "Beauty & Personal Care", "Urban Weave", "A coordinated makeup set with everyday colour essentials for getting ready at home or away.", ["Kit: face and eye essentials", "Finish: mixed", "Use: daily/occasion"]],
  ["prod-beauty-2", "Gillette Mach3 Turbo Razor", 499, "Beauty & Personal Care", "Urban Weave", "A three-blade razor with a lubricating strip and replacement cartridge for familiar daily grooming.", ["Blades: 3", "Handle: reusable", "Cartridge: replaceable"]],
  ["prod-beauty-3", "Mamaearth Vitamin C Face Serum", 599, "Beauty & Personal Care", "Urban Weave", "A lightweight 10% vitamin C serum for a simple morning routine after cleansing.", ["Volume: 30 ml", "Key ingredient: vitamin C", "Use: face serum"]],
  ["prod-beauty-4", "Biotique Bio Kelp Shampoo 800ml", 449, "Beauty & Personal Care", "Urban Weave", "An 800 ml shampoo bottle in a value size for keeping a regular hair-wash routine stocked.", ["Volume: 800 ml", "Hair type: all", "Use: rinse-off"]],
  ["prod-beauty-5", "Nivea Soft Light Moisturiser 300ml", 279, "Beauty & Personal Care", "Urban Weave", "A light daily moisturiser in a 300 ml tub for hands and skin.", ["Volume: 300 ml", "Texture: light cream", "Use: face and body"]],
  ["prod-beauty-6", "Philips BHD006 Hair Dryer", 1299, "Beauty & Personal Care", "Urban Weave", "A compact 1600 W hair dryer with multiple heat settings for everyday styling.", ["Power: 1600 W", "Settings: 3", "Foldable handle: yes"]],
  ["prod-toy-1", "Fisher Price Baby Walker", 3499, "Toys & Baby Products", "HomeNest", "A supportive activity walker for supervised play as little ones explore their first steps.", ["Age guidance: 6+ months", "Use: supervised play", "Activity tray: included"]],
  ["prod-toy-2", "Pampers Active Baby Diapers Size M", 1399, "Toys & Baby Products", "HomeNest", "A value pack of medium-size baby diapers for keeping everyday changing supplies ready.", ["Size: M", "Pack: 62", "Fit: taped diaper"]],
  ["prod-toy-3", "Lego Classic Creative Building Set", 2799, "Toys & Baby Products", "HomeNest", "A colourful assortment of building bricks for open-ended projects and creative play.", ["Bricks: 484", "Age guidance: 4+", "Pieces: assorted"]],
  ["prod-toy-4", "Barbie Dreamhouse Playset", 8999, "Toys & Baby Products", "HomeNest", "A multi-room dollhouse playset with furniture pieces for imaginative room-by-room play.", ["Rooms: 3", "Accessories: included", "Doll: sold separately"]],
  ["prod-toy-5", "Chicco Baby Carry Cot", 4299, "Toys & Baby Products", "HomeNest", "A portable carry cot with padded sides for keeping a newborn settled during short trips.", ["Age guidance: newborn", "Carry handles: yes", "Use: supervised"]],
  ["prod-toy-6", "Hot Wheels Track Builder Set", 1999, "Toys & Baby Products", "HomeNest", "A modular track set that can be rearranged into different layouts for toy-car races.", ["Pieces: modular track", "Age guidance: 6+", "Car: included"]],
];

const PRODUCT_IMAGE_IDS = [
  "1511707171634-5f897ff02aa9", "1598327105666-5b89351aff97", "1512499617640-c74ae3a79d37",
  "1592899677977-9c10ca588bbd", "1510557880182-3d4d3cba35a5", "1523206489230-c012c64b2b48",
  "1483985988355-763728e1935b", "1523381210434-271e8be1f52b", "1485968579580-b6d095142e6e",
  "1490481651871-ab68de25d43d", "1434389677669-e08b4cac3105", "1551232864-3f0890e580d9",
  "1556911220-e15b29be8c8f", "1556912172-45b7abe8b7e1", "1556911261-6bd341186b2f",
  "1555041469-a586c61ea9bc", "1556911220-bff31c812dba", "1493663284031-b7e3aefcae8e",
  "1544947950-fa07a98d237f", "1512820790803-83ca734da794", "1543002588-bfa74002ed7e",
  "1456513080510-7bf3a84b82f8", "1524995997946-a1c2e315a42f", "1507842217343-583bb7270b66",
  "1517836357463-d25dfeac3438", "1579952363873-27f3bade9f55", "1531415074968-036ba1b575da",
  "1571019613454-1cb2f99b2d8b", "1576678927484-cc907957088c", "1546483875-ad9014c88eba",
  "1608248543803-ba4f8c70ae0b", "1596462502278-27bfdc403348", "1556228720-195a672e8a03",
  "1601049541289-9b1b7bbbfe19", "1598440947619-2c35fc9aa908", "1620916566398-39f1143ab7be",
  "1596461404969-9ae70f2830c1", "1560961911-ba7ef651a56c", "1558060370-d644479cb6f7",
  "1599623560574-39d485900c95", "1587654780291-39c9404d746b", "1566576912321-d58ddd7a6088",
];

if (PRODUCT_IMAGE_IDS.length !== CATALOG.length || new Set(PRODUCT_IMAGE_IDS).size !== CATALOG.length) {
  throw new Error("Every seeded marketplace product must have a unique image.");
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function ensureUser({ email, name, role }) {
  let user = await User.findOne({ email });
  if (!user) {
    user = new User({ email, name, role });
    await user.setPassword(DEMO_PASSWORD);
    await user.save();
  } else if (user.role !== role) {
    throw new Error(`Seed account ${email} is already registered as ${user.role}`);
  }
  return user;
}

async function refreshDemoProductImages() {
  const slugs = CATALOG.map(([, title]) => slugify(title));
  const activeMatches = await Product.countDocuments({ slug: { $in: slugs }, status: "active" });
  if (activeMatches !== CATALOG.length) {
    throw new Error(`Expected ${CATALOG.length} active demo products; found ${activeMatches}`);
  }

  const operations = CATALOG.map(([, title], index) => ({
    updateOne: {
      filter: { slug: slugify(title), status: "active" },
      update: {
        $set: {
          images: [`https://images.unsplash.com/photo-${PRODUCT_IMAGE_IDS[index]}?auto=format&fit=crop&w=960&q=82`],
        },
      },
    },
  }));
  const result = await Product.bulkWrite(operations, { ordered: true });
  return { expected: CATALOG.length, matched: result.matchedCount, updated: result.modifiedCount };
}

async function seedMarketplace() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo marketplace accounts cannot be seeded in production");
  }

  const merchantsByName = new Map();
  for (const [index, store] of STORES.entries()) {
    const user = await ensureUser({ email: store.email, name: store.name, role: "merchant" });
    let merchant = await Merchant.findOne({ userId: user._id });
    const existingDefault = await Merchant.exists({
      isDefaultStore: true,
      ...(merchant ? { _id: { $ne: merchant._id } } : {}),
    });
    const merchantValues = {
      userId: user._id,
      name: store.name,
      email: store.email,
      storeName: store.name,
      slug: store.key,
      city: store.city,
      description: store.description,
      status: "approved",
      isDefaultStore: index === 0 && !existingDefault,
      ...store.rules,
    };
    if (merchant) Object.assign(merchant, merchantValues);
    else merchant = new Merchant({ _id: user._id, ...merchantValues });
    await merchant.save();
    merchantsByName.set(store.name, merchant);
  }

  const productsByLegacyId = new Map();
  for (const [index, [legacyId, title, price, category, storeName, description, specs]] of CATALOG.entries()) {
    const slug = slugify(title);
    const merchant = merchantsByName.get(storeName);
    const imageUrl = `https://images.unsplash.com/photo-${PRODUCT_IMAGE_IDS[index]}?auto=format&fit=crop&w=960&q=82`;
    const product = await Product.findOneAndUpdate(
      { slug },
      {
        $set: {
          merchantId: merchant._id,
          title,
          description,
          category,
          brand: title.split(" ")[0],
          images: [imageUrl],
          price,
          mrp: Math.ceil((price / 0.86) / 10) * 10,
          stock: 8 + (Number(legacyId.split("-").pop()) % 9),
          sku: legacyId.toUpperCase(),
          tags: [category, title.split(" ")[0]],
          specs: Object.fromEntries(specs.map((spec, index) => [`Detail ${index + 1}`, spec])),
          status: "active",
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    productsByLegacyId.set(legacyId, product);
  }

  const customerSeeds = [
    { email: "ravi.low@tradetrust.example", name: "Ravi Mehta", score: 32, level: "Low" },
    { email: "ananya.mid@tradetrust.example", name: "Ananya Iyer", score: 58, level: "Medium" },
    { email: "kabir.high@tradetrust.example", name: "Kabir Shah", score: 88, level: "High" },
  ];
  const customers = [];
  for (const seed of customerSeeds) {
    const user = await ensureUser({ email: seed.email, name: seed.name, role: "customer" });
    let customer = await Customer.findOne({ userId: user._id });
    if (!customer) customer = new Customer({ userId: user._id, name: seed.name, email: seed.email });
    customer.name = seed.name;
    customer.email = seed.email;
    await customer.save();
    const existingScore = await Score.findOne({ customerId: customer._id }).sort({ createdAt: -1 });
    if (!existingScore) {
      await Score.create({
        customerId: customer._id,
        score: seed.score,
        level: seed.level,
        eventType: "seed_demo",
        reasons: ["Demo profile with seeded payment history"],
      });
    }
    customers.push({ customer, score: seed.score });
  }

  const reviewTexts = [
    ["Clear display and dependable battery for my commute.", "Good value and the delivery updates were useful."],
    ["The fabric is comfortable in warm weather.", "Fit was as described and it arrived neatly packed."],
    ["Useful addition to our kitchen; setup was straightforward.", "Product matched the listed specifications."],
  ];
  let seededReviews = 0;
  for (const [index, { customer }] of customers.entries()) {
    const product = productsByLegacyId.get(["prod-elec-2", "prod-fash-1", "prod-home-1"][index]);
    let order = await Order.findOne({ customerId: customer._id, merchantId: String(product.merchantId), items: { $elemMatch: { productId: String(product._id) } } });
    if (!order) {
      order = await Order.create({
        customerId: customer._id,
        merchantId: String(product.merchantId),
        items: [{ productId: String(product._id), name: product.title, price: product.price, qty: 1 }],
        amount: product.price,
        paymentOption: index === 0 ? "pay_now" : "installment",
        status: index === 2 ? "paid" : "pending",
        metadata: { seededDemo: true },
      });
    }
    const reviewExists = await Review.exists({ orderId: order._id, productId: product._id, customerId: customer._id });
    if (!reviewExists) {
      await Review.create({
        productId: product._id,
        customerId: customer._id,
        orderId: order._id,
        rating: 4 + (index % 2),
        title: "Verified order",
        body: reviewTexts[index][0],
        verifiedPurchase: true,
      });
      seededReviews += 1;
    }
  }

  return {
    merchants: STORES.length,
    customers: customerSeeds.length,
    products: productsByLegacyId.size,
    reviewsCreated: seededReviews,
  };
}

module.exports = { seedMarketplace, refreshDemoProductImages, DEMO_PASSWORD };
