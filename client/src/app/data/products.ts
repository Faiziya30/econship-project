export interface CatalogProduct {
  id: string;
  slug?: string;
  name: string;
  price: number;
  description: string;
  category: string;
  badge?: string;
  fulfillment?: string;
  creditHint?: string;
  imageUrl: string;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  minimumScore: number;
  stock?: number;
  brand?: string;
  images?: string[];
  merchant?: { storeName: string; slug: string; city?: string; logoUrl?: string };
  specs?: Record<string, string>;
  status?: 'active' | 'draft' | 'archived';
}

const descriptions: Record<string, string> = {
  'prod-elec-1': 'A 5G handset for everyday browsing, calls and streaming, with a bright display for life on the move.',
  'prod-elec-2': 'A versatile Galaxy phone for staying connected, capturing everyday moments and managing a full day out.',
  'prod-elec-3': 'A camera-focused 5G phone for detailed portraits and a polished screen for films and scrolling.',
  'prod-elec-4': 'A performance-minded phone for responsive apps, smooth entertainment and fast everyday connections.',
  'prod-elec-5': 'A portrait-ready smartphone with a refined finish, made to move easily from workday to evening.',
  'prod-elec-6': 'A distinctive, minimalist phone for people who want a clean interface and a design that stands apart.',
  'prod-fash-1': 'A coordinated cotton kurta set with an easy, occasion-ready feel for warm days and family gatherings.',
  'prod-fash-2': 'A smart-casual shirt that pairs neatly with denim or tailored trousers for a versatile weekly rotation.',
  'prod-fash-3': 'A flowing Anarkali silhouette for celebrations, with an expressive look suited to festive evenings.',
  'prod-fash-4': 'A classic slim-fit denim staple designed to pair with tees, shirts and everyday layers.',
  'prod-fash-5': 'An easy ethnic top that brings a patterned finish to simple trousers and everyday outfits.',
  'prod-fash-6': 'A tailored formal layer for interviews, celebrations and occasions that call for a sharper look.',
  'prod-home-1': 'A compact mixer grinder for blending, grinding and preparing everyday ingredients in the home kitchen.',
  'prod-home-2': 'A practical gas stove for daily cooking, with a streamlined footprint for a busy kitchen counter.',
  'prod-home-3': 'A coordinated 27-piece dinner set for setting the table for weeknight meals and guests alike.',
  'prod-home-4': 'A fast-heating water heater for a more comfortable morning routine during cooler months.',
  'prod-home-5': 'A centre table with a clean, practical profile for keeping living-room essentials within reach.',
  'prod-home-6': 'A granite-finish cookware set for everyday stovetop meals, from quick breakfasts to family dinners.',
  'prod-book-1': 'A Hindi edition exploring how personal habits and psychology can shape the way we think about money.',
  'prod-book-2': 'A consolidated Class 12 NCERT collection for keeping core study material together through exam season.',
  'prod-book-3': 'A polished pen set for note-taking, desk use or a thoughtful everyday stationery gift.',
  'prod-book-4': 'A bundled set of ruled notebooks for class notes, project drafts and daily lists.',
  'prod-book-5': 'Five popular Chetan Bhagat titles gathered into one convenient reading bundle.',
  'prod-book-6': 'A multi-ream pack of A4 printer paper for home-office documents, assignments and everyday printing.',
  'prod-sport-1': 'A size 5 football for passing drills, casual matches and weekend play on the local pitch.',
  'prod-sport-2': 'An 8mm cushioned yoga mat for home stretches, mobility sessions and steady daily practice.',
  'prod-sport-3': 'A Kashmir willow cricket bat for backyard practice and friendly games with a full-size feel.',
  'prod-sport-4': 'Adjustable dumbbells that make strength sessions easier to set up in a compact home workout space.',
  'prod-sport-5': 'A durable shuttlecock tube for practice rallies, club sessions and keeping a spare set in your kit bag.',
  'prod-sport-6': 'A lightweight running shoe for daily road miles, brisk walks and comfortable everyday movement.',
  'prod-beauty-1': 'A coordinated makeup kit that brings everyday colour essentials together for getting ready at home or away.',
  'prod-beauty-2': 'A multi-blade razor with replacement cartridges for a close, familiar grooming routine.',
  'prod-beauty-3': 'A lightweight vitamin C serum for a simple morning skincare routine after cleansing.',
  'prod-beauty-4': 'A large-format shampoo bottle for keeping a regular hair-wash routine stocked for longer.',
  'prod-beauty-5': 'A soft daily moisturiser in a generous tub for keeping hands and skin feeling comfortable.',
  'prod-beauty-6': 'A compact hair dryer for quick everyday styling and an easy-to-store bathroom essential.',
  'prod-toy-1': 'A supportive baby walker for supervised play as little ones explore their first steps around home.',
  'prod-toy-2': 'A value pack of baby diapers in size M for keeping everyday changing supplies close at hand.',
  'prod-toy-3': 'A classic assortment of colourful building bricks for open-ended projects and creative play.',
  'prod-toy-4': 'A multi-room dollhouse playset for imaginative stories, room-by-room play and a standout gift.',
  'prod-toy-5': 'A portable carry cot for keeping a newborn settled during short trips and visits.',
  'prod-toy-6': 'A modular Hot Wheels track set for building, rearranging and racing different course layouts.'
};

const categoryImages: Record<string, string[]> = {
  Electronics: [
    'photo-1511707171634-5f897ff02aa9', 'photo-1598327105666-5b89351aff97',
    'photo-1512499617640-c74ae3a79d37', 'photo-1592899677977-9c10ca588bbd',
    'photo-1510557880182-3d4d3cba35a5', 'photo-1517336714731-489689fd1ca8'
  ],
  Fashion: [
    'photo-1483985988355-763728e1935b', 'photo-1490481651871-ab68de25d43d',
    'photo-1485968579580-b6d095142e6e', 'photo-1529139574466-a303027c1d8b',
    'photo-1485230895905-ec40ba36b9bc', 'photo-1591047139829-d91aecb6caea'
  ],
  'Home & Kitchen': [
    'photo-1556911220-e15b29be8c8f', 'photo-1556912172-45b7abe8b7e1',
    'photo-1495521821757-a1efb6729352', 'photo-1555041469-a586c61ea9bc',
    'photo-1600210492486-724fe5c67fb0', 'photo-1600566753086-00f18fb6b3ea'
  ],
  'Books & Stationery': [
    'photo-1544947950-fa07a98d237f', 'photo-1512820790803-83ca734da794',
    'photo-1532012197267-da84d127e765', 'photo-1455390582262-044cdead277a',
    'photo-1519682337058-a94d519337bc', 'photo-1456735190827-d1262f71b8a3'
  ],
  'Sports & Fitness': [
    'photo-1517836357463-d25dfeac3438', 'photo-1518611012118-696072aa579a',
    'photo-1574629810360-7efbbe195018', 'photo-1534438327276-14e5300c3a48',
    'photo-1579952363873-27f3bade9f55', 'photo-1461896836934-ffe607ba8211'
  ],
  'Beauty & Personal Care': [
    'photo-1608248543803-ba4f8c70ae0b', 'photo-1596462502278-27bfdc403348',
    'photo-1601049541289-9b1b7bbbfe19', 'photo-1571781926291-c477ebfd024b',
    'photo-1556229010-6c3f2c9ca5f8', 'photo-1522335789203-aabd1fc54bc9'
  ],
  'Toys & Baby Products': [
    'photo-1596461404969-9ae70f2830c1', 'photo-1566576912321-d58ddd7a6088',
    'photo-1587654780291-39c9404d746b', 'photo-1599623560574-39d485900c95',
    'photo-1516627145497-ae6968895b74', 'photo-1596461404969-9ae70f2830c1'
  ]
};

const catalog: Array<[string, string, number, string, string, string, string]> = [
  ['prod-elec-1', 'OnePlus Nord CE 3 Lite 5G', 19999, 'Electronics', 'Bestseller', 'Next-day delivery', 'Score 70+ offer: deposit-free pay later'],
  ['prod-elec-2', 'Samsung Galaxy M34 5G', 17999, 'Electronics', 'Hot Deal', 'Ships tomorrow', 'On-time payments may unlock accessories'],
  ['prod-elec-3', 'Realme 11 Pro+ 5G', 25999, 'Electronics', 'Premium Choice', '2-day delivery', 'Score 60–70: pay later with 15% deposit'],
  ['prod-elec-4', 'Mi 11X Pro 5G', 31999, 'Electronics', 'Trending', 'Ships in 24h', 'Score 75+ offer: warranty and screen protection'],
  ['prod-elec-5', 'Vivo V29 Pro 5G', 36999, 'Electronics', 'New Launch', 'Express delivery', 'KYC completion for approval'],
  ['prod-elec-6', 'Nothing Phone (2)', 44999, 'Electronics', 'Exclusive', 'Same-day delivery available', 'UPI link for four-part, zero-interest installments'],
  ['prod-fash-1', 'Fabindia Cotton Kurta Set', 2499, 'Fashion', 'Handcrafted', 'Ships in 2 days', 'Score 65+ early access to festive collection'],
  ['prod-fash-2', 'Allen Solly Casual Shirt', 1599, 'Fashion', 'Bestseller', 'Next-day delivery', 'Buy three for installment offer without processing fee'],
  ['prod-fash-3', 'Biba Anarkali Suit', 3999, 'Fashion', 'Wedding Special', 'Ships tomorrow', 'Pay-later offer above ₹3000'],
  ['prod-fash-4', 'Levis 511 Slim Fit Jeans', 2999, 'Fashion', 'Classic', 'Free pickup available', 'Score 70+ additional discount'],
  ['prod-fash-5', 'W for Woman Ethnic Top', 1299, 'Fashion', 'Trending', 'Ships in 24h', 'First-time buyer offer above ₹999'],
  ['prod-fash-6', 'Peter England Formal Blazer', 4499, 'Fashion', 'Premium', 'Ships in 3 days', 'EMI offer above ₹4000'],
  ['prod-home-1', 'Prestige Iris Plus Mixer Grinder', 3899, 'Home & Kitchen', 'Top Rated', 'Next-day delivery', 'Score 68+ no-cost EMI offer for three months'],
  ['prod-home-2', 'Butterfly Premium Gas Stove', 4299, 'Home & Kitchen', 'Bestseller', 'Free installation', 'Score 55–70: pay later with 20% deposit'],
  ['prod-home-3', 'Cello Opalware Dinner Set 27 Pcs', 2199, 'Home & Kitchen', 'Value Pack', 'Ships tomorrow', 'Bundle offers with kitchen items'],
  ['prod-home-4', 'Havells Instanio Water Heater', 6999, 'Home & Kitchen', 'Winter Essential', 'Expert installation included', 'Score 72+ extended warranty offer'],
  ['prod-home-5', 'Nilkamal Centre Table', 3499, 'Home & Kitchen', 'New Arrival', 'Assembly included', 'Three installments without extra charges'],
  ['prod-home-6', 'Wonderchef Granite Cookware Set', 4899, 'Home & Kitchen', 'Chef’s Choice', 'Ships in 2 days', 'Phone verification for approval'],
  ['prod-book-1', 'The Psychology of Money - Hindi', 299, 'Books & Stationery', 'Bestseller', 'Ships tomorrow', 'Buy three for 15% discount'],
  ['prod-book-2', 'NCERT Complete Set Class 12', 1899, 'Books & Stationery', 'Education Essential', 'Express delivery', 'Special pay-later terms for students'],
  ['prod-book-3', 'Parker Jotter Ballpoint Pen Set', 899, 'Books & Stationery', 'Premium Gift', 'Ships in 24h', 'Score 65+ unlocks luxury stationery collection'],
  ['prod-book-4', 'Classmate Pulse Notebook Bundle', 549, 'Books & Stationery', 'Value Pack', 'Next-day delivery', 'Monthly subscription discount'],
  ['prod-book-5', 'Chetan Bhagat Bundle (5 Books)', 999, 'Books & Stationery', 'Bundle Offer', 'Ships tomorrow', 'Pay later offered for book bundles'],
  ['prod-book-6', 'HP OfficeJet A4 Printer Paper', 399, 'Books & Stationery', 'Office Essential', 'Same-day delivery available', 'Special terms for bulk orders'],
  ['prod-sport-1', 'Nivia Storm Football Size 5', 899, 'Sports & Fitness', 'Popular', 'Ships in 24h', 'Score 60+ unlocks sports-equipment installments'],
  ['prod-sport-2', 'Decathlon Domyos Yoga Mat 8mm', 1299, 'Sports & Fitness', 'Eco-Friendly', 'Next-day delivery', 'Zero-interest pay later for fitness equipment'],
  ['prod-sport-3', 'Cosco Cricket Bat Kashmir Willow', 2499, 'Sports & Fitness', 'Cricket Season', 'Ships tomorrow', 'Bundle with pads and gloves for improved terms'],
  ['prod-sport-4', 'Boldfit Adjustable Dumbbells 10kg', 1899, 'Sports & Fitness', 'Home Gym', 'Free delivery', 'Score 70+ fitness-subscription discount'],
  ['prod-sport-5', 'Yonex Mavis 350 Shuttlecock', 849, 'Sports & Fitness', 'Tournament Grade', 'Ships in 2 days', 'Monthly shuttle subscription offer'],
  ['prod-sport-6', 'Nike Revolution 6 Running Shoes', 3995, 'Sports & Fitness', 'Bestseller', 'Express shipping', 'Four installments without extra cost'],
  ['prod-beauty-1', 'Lakme Absolute Makeup Kit', 2499, 'Beauty & Personal Care', 'Combo Pack', 'Ships tomorrow', 'Score 65+ unlocks beauty-subscription benefits'],
  ['prod-beauty-2', 'Gillette Mach3 Turbo Razor', 499, 'Beauty & Personal Care', 'Men’s Grooming', 'Next-day delivery', 'Monthly blade-refill subscription savings'],
  ['prod-beauty-3', 'Mamaearth Vitamin C Face Serum', 599, 'Beauty & Personal Care', 'Natural & Safe', 'Ships in 24h', 'Buy three for payment flexibility'],
  ['prod-beauty-4', 'Biotique Bio Kelp Shampoo 800ml', 449, 'Beauty & Personal Care', 'Ayurvedic', 'Ships tomorrow', 'Score 60+ combo discounts on haircare'],
  ['prod-beauty-5', 'Nivea Soft Light Moisturiser 300ml', 279, 'Beauty & Personal Care', 'Dermatologist Tested', 'Same-day delivery', 'First-purchase approval offer'],
  ['prod-beauty-6', 'Philips BHD006 Hair Dryer', 1299, 'Beauty & Personal Care', 'Salon Quality', 'Ships in 2 days', 'EMI offer above ₹1000'],
  ['prod-toy-1', 'Fisher Price Baby Walker', 3499, 'Toys & Baby Products', 'Parent’s Choice', 'Ships tomorrow', 'Pay later offered above ₹2500'],
  ['prod-toy-2', 'Pampers Active Baby Diapers Size M', 1399, 'Toys & Baby Products', 'Subscribe & Save', 'Next-day delivery', 'Monthly delivery subscription with payment flexibility'],
  ['prod-toy-3', 'Lego Classic Creative Building Set', 2799, 'Toys & Baby Products', 'Educational', 'Ships in 24h', 'Score 68+ unlocks toy-collection installments'],
  ['prod-toy-4', 'Barbie Dreamhouse Playset', 8999, 'Toys & Baby Products', 'Premium Gift', 'Free assembly', 'Six installments without interest'],
  ['prod-toy-5', 'Chicco Baby Carry Cot', 4299, 'Toys & Baby Products', 'Newborn Essential', 'Express delivery', 'Special credit approval for new parents'],
  ['prod-toy-6', 'Hot Wheels Track Builder Set', 1999, 'Toys & Baby Products', 'Action Packed', 'Ships tomorrow', 'Bundle with other sets for better terms']
];

export const PRODUCTS: CatalogProduct[] = catalog.map(
  ([id, name, price, category, badge, fulfillment, creditHint], index) => {
    const imageIndex = Number(id.split('-').at(-1)) - 1;
    const imageId = categoryImages[category][imageIndex];
    const discountPercent = 10 + (index % 5) * 2;
    const originalPrice = Math.ceil((price / (1 - discountPercent / 100)) / 10) * 10;
    const scoreGuide = creditHint.match(/\bscore\s*(\d+)/i);

    return {
      id,
      name,
      price,
      category,
      badge,
      fulfillment,
      creditHint,
      description: descriptions[id],
      imageUrl: `https://images.unsplash.com/${imageId}?auto=format&fit=crop&w=960&q=82`,
      originalPrice,
      rating: Number((4.3 + (index % 7) * 0.1).toFixed(1)),
      reviewCount: 34 + ((index * 47) % 416),
      minimumScore: scoreGuide ? Number(scoreGuide[1]) : 70
    };
  }
);
