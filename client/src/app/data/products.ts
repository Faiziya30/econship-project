export interface CatalogProduct {
  id: string;
  name: string;
  price: number;
  description: string;
  category: string;
  badge?: string;
  fulfillment?: string;
  creditHint?: string;
}

const descriptions: Record<string, string> = {
  Electronics: 'Thoughtful everyday technology, selected for dependable performance.',
  Fashion: 'An easy-to-wear wardrobe pick, ready for your next occasion.',
  'Home & Kitchen': 'A considered home essential made for everyday routines.',
  'Books & Stationery': 'A practical pick for curious minds, study, or work.',
  'Sports & Fitness': 'Gear to support your next session, at home or outdoors.',
  'Beauty & Personal Care': 'A simple personal-care essential for your daily ritual.',
  'Toys & Baby Products': 'A thoughtful pick for playtime and family life.'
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
  ([id, name, price, category, badge, fulfillment, creditHint]) => ({
    id,
    name,
    price,
    category,
    badge,
    fulfillment,
    creditHint,
    description: descriptions[category] ?? 'A useful pick for your everyday routine.'
  })
);
