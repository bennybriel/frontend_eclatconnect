// Local preview only: a fictional demo marketplace for screenshots and the promo video.
// Every name is made up; phone numbers are placeholders.
const now = Date.now();
const ago = h => new Date(now - h * 3600 * 1000).toISOString();
const PHONE = '08000000000';

export const DEMO = {
  '/api/public/categories': [
    { id: 'b1', name: 'Food & drinks', target_type: 'BUSINESS' },
    { id: 'b2', name: 'Printing', target_type: 'BUSINESS' },
    { id: 'b3', name: 'Phones & gadgets', target_type: 'BUSINESS' },
    { id: 'b4', name: 'Pharmacy', target_type: 'BUSINESS' },
    { id: 'b5', name: 'Fashion', target_type: 'BUSINESS' },
    { id: 'a1', name: 'Tailoring', target_type: 'ARTISAN' },
    { id: 'a2', name: 'Electrical', target_type: 'ARTISAN' },
    { id: 'a3', name: 'Hair & beauty', target_type: 'ARTISAN' },
    { id: 'a4', name: 'Plumbing', target_type: 'ARTISAN' },
    { id: 'p1', name: 'Electronics', target_type: 'PRODUCT' },
    { id: 'p2', name: 'Books', target_type: 'PRODUCT' },
    { id: 's1', name: 'Laundry', target_type: 'SERVICE' },
    { id: 's2', name: 'Repairs', target_type: 'SERVICE' },
    { id: 's3', name: 'Delivery', target_type: 'SERVICE' },
  ],
  '/api/public/locations': [
    { id: 'l1', area: 'Under G', landmark: 'Near LAUTECH main gate' },
    { id: 'l2', area: 'Adenike', landmark: 'Bovas axis' },
    { id: 'l3', area: 'Aroje', landmark: 'Aroje junction' },
    { id: 'l4', area: 'Takie', landmark: 'Takie square' },
    { id: 'l5', area: 'LAUTECH Campus', landmark: 'Inside the school' },
  ],
  '/api/public/providers': [
    { id: 'pv1', type: 'BUSINESS', name: 'Golden Spoon Kitchen', category_name: 'Food & drinks', category_id: 'b1', location_area: 'Under G', description: 'Hot jollof, fried rice and swallow, cooked fresh every afternoon. Delivery to hostels around Under G.', phone: PHONE, verified: true, avg_rating: 4.8, review_count: 42, created_at: ago(30) },
    { id: 'pv2', type: 'BUSINESS', name: 'QuickPrint Hub', category_name: 'Printing', category_id: 'b2', location_area: 'LAUTECH Campus', description: 'Printing, binding, lamination and project typing. Same-day for final-year projects.', phone: PHONE, verified: true, avg_rating: 4.7, review_count: 31, created_at: ago(60) },
    { id: 'pv3', type: 'BUSINESS', name: 'Gadget Corner', category_name: 'Phones & gadgets', category_id: 'b3', location_area: 'Adenike', description: 'Phones, chargers, power banks and accessories, with a 7-day warranty on every device.', phone: PHONE, verified: true, avg_rating: 4.6, review_count: 18, created_at: ago(5) },
    { id: 'pv4', type: 'BUSINESS', name: 'CareWell Pharmacy', category_name: 'Pharmacy', category_id: 'b4', location_area: 'Takie', description: 'Licensed pharmacy with a pharmacist on duty from 8am to 9pm.', phone: PHONE, verified: true, avg_rating: 4.9, review_count: 25, created_at: ago(90) },
    { id: 'pv5', type: 'BUSINESS', name: 'Trendy Threads', category_name: 'Fashion', category_id: 'b5', location_area: 'Aroje', description: 'Ready-to-wear and native fabrics. New arrivals every Friday.', phone: PHONE, verified: false, avg_rating: 4.3, review_count: 9, created_at: ago(2) },
    { id: 'pv6', type: 'BUSINESS', name: 'Campus Mart', category_name: 'Food & drinks', category_id: 'b1', location_area: 'Under G', description: 'Provisions, snacks and drinks at student prices. Open late.', phone: PHONE, verified: false, created_at: ago(12) },
    { id: 'pv7', type: 'BUSINESS', name: 'Fresh Bites Bakery', category_name: 'Food & drinks', category_id: 'b1', location_area: 'Adenike', description: 'Bread, meat pies and cakes baked every morning. Orders for birthdays and events.', phone: PHONE, verified: true, avg_rating: 4.5, review_count: 14, created_at: ago(48) },
    { id: 'pv8', type: 'BUSINESS', name: 'Prime Stationery', category_name: 'Printing', category_id: 'b2', location_area: 'LAUTECH Campus', description: 'Notebooks, lab coats, calculators and drawing sets.', phone: PHONE, verified: false, created_at: ago(70) },
    { id: 'ar1', type: 'PROFESSIONAL', name: 'Adeola Stitches', category_name: 'Tailoring', category_id: 'a1', location_area: 'Adenike', description: 'Native and corporate wear, alterations in 24 hours. Fittings at your hostel on request.', phone: PHONE, verified: true, avg_rating: 4.9, review_count: 37, created_at: ago(20) },
    { id: 'ar2', type: 'PROFESSIONAL', name: 'Bright Spark Electricals', category_name: 'Electrical', category_id: 'a2', location_area: 'Under G', description: 'Wiring, sockets, inverter and solar installation. Fast call-outs around campus.', phone: PHONE, verified: true, avg_rating: 4.7, review_count: 22, created_at: ago(8) },
    { id: 'ar3', type: 'PROFESSIONAL', name: 'Crown Cuts', category_name: 'Hair & beauty', category_id: 'a3', location_area: 'Takie', description: 'Barbing, beard shaping and home service on weekends.', phone: PHONE, verified: false, avg_rating: 4.4, review_count: 11, created_at: ago(4) },
    { id: 'ar4', type: 'PROFESSIONAL', name: 'FlowFix Plumbing', category_name: 'Plumbing', category_id: 'a4', location_area: 'Aroje', description: 'Leaks, taps, toilets and water tanks. Fair prices, clean work.', phone: PHONE, verified: true, avg_rating: 4.6, review_count: 16, created_at: ago(36) },
    { id: 'ar5', type: 'PROFESSIONAL', name: 'Braids by Temi', category_name: 'Hair & beauty', category_id: 'a3', location_area: 'Under G', description: 'Knotless braids, cornrows and locs. Book a slot on WhatsApp.', phone: PHONE, verified: true, avg_rating: 4.8, review_count: 29, created_at: ago(15) },
  ],
  '/api/public/listings': [
    { id: 'li1', provider_id: 'pv3', provider_name: 'Gadget Corner', kind: 'PRODUCT', category_name: 'Electronics', category_id: 'p1', name: '20,000mAh power bank', description: 'Fast charging, two USB ports and a torch. Lasts through a full day of lectures.', price: 15000, location_area: 'Adenike', phone: PHONE, created_at: ago(3) },
    { id: 'li2', provider_id: 'pv3', provider_name: 'Gadget Corner', kind: 'PRODUCT', category_name: 'Electronics', category_id: 'p1', name: 'Rechargeable standing fan', description: 'Works for up to 8 hours on a full charge. Perfect for hostel nights.', price: 32000, location_area: 'Adenike', phone: PHONE, created_at: ago(26) },
    { id: 'li3', provider_id: 'pv8', provider_name: 'Prime Stationery', kind: 'PRODUCT', category_name: 'Books', category_id: 'p2', name: 'Engineering drawing set', description: 'Complete set for first-year drawing classes.', price: 6500, location_area: 'LAUTECH Campus', phone: PHONE, created_at: ago(50) },
    { id: 'li4', provider_id: 'pv3', provider_name: 'Gadget Corner', kind: 'PRODUCT', category_name: 'Electronics', category_id: 'p1', name: 'Wireless earbuds', description: 'Clear sound, 20 hours with the case.', price: 18000, location_area: 'Adenike', phone: PHONE, created_at: ago(9) },
    { id: 'sv1', provider_id: 'pv9', provider_name: 'FreshFold Laundry', kind: 'SERVICE', category_name: 'Laundry', category_id: 's1', name: 'Wash, dry and fold', description: 'Pick-up from your hostel, back in 48 hours, neatly folded.', price: 2500, location_area: 'Under G', phone: PHONE, created_at: ago(7) },
    { id: 'sv2', provider_id: 'pv3', provider_name: 'Gadget Corner', kind: 'SERVICE', category_name: 'Repairs', category_id: 's2', name: 'Phone screen replacement', description: 'Most models fixed the same day, with a 30-day warranty.', price: 12000, location_area: 'Adenike', phone: PHONE, created_at: ago(14) },
    { id: 'sv3', provider_id: 'pv10', provider_name: 'Swift Dispatch', kind: 'SERVICE', category_name: 'Delivery', category_id: 's3', name: 'Same-day campus delivery', description: 'Food, documents and parcels delivered within the hour around campus.', price: 800, location_area: 'LAUTECH Campus', phone: PHONE, created_at: ago(22) },
  ],
  '/api/public/requests': [
    { id: 'rq1', customer_id: 'u1', title: 'Laundry pickup this weekend', description: 'Two bags of clothes, pick-up on Saturday morning.', request_type: 'SERVICE', category_name: 'Laundry', budget: 4000, location_area: 'Under G', location: 'Under G', status: 'OPEN', created_at: ago(1) },
    { id: 'rq2', customer_id: 'u2', title: 'Cracked phone screen fix', description: 'Tecno Spark, screen cracked but touch works.', request_type: 'SERVICE', category_name: 'Repairs', budget: 10000, location_area: 'Adenike', location: 'Adenike', status: 'OPEN', created_at: ago(3) },
    { id: 'rq3', customer_id: 'u3', title: 'Tailor for a dinner outfit', description: 'Native outfit for an event in two weeks.', request_type: 'SERVICE', category_name: 'Tailoring', budget: 15000, location_area: 'Takie', location: 'Takie', status: 'OPEN', created_at: ago(6) },
    { id: 'po1', customer_id: 'u4', title: 'HP laptop, 8GB RAM', description: 'Used for one year, battery holds 4 hours. Charger included.', request_type: 'PREOWNED_SALE', condition: 'Used - Good Condition', category_name: 'Electronics', budget: 185000, location_area: 'Under G', location: 'Under G', customer_phone: PHONE, availability_status: 'AVAILABLE', created_at: ago(2) },
    { id: 'po2', customer_id: 'u5', title: 'Reading table and chair', description: 'Solid wood, moving out of my hostel.', request_type: 'PREOWNED_SALE', condition: 'Used - Like New', category_name: 'Furniture', budget: 22000, location_area: 'Adenike', location: 'Adenike', customer_phone: PHONE, availability_status: 'AVAILABLE', created_at: ago(11) },
    { id: 'po3', customer_id: 'u6', title: 'Gas cylinder, 6kg', description: 'With burner, works perfectly.', request_type: 'PREOWNED_SALE', condition: 'Used - Good Condition', category_name: 'Home', budget: 18000, location_area: 'Aroje', location: 'Aroje', customer_phone: PHONE, availability_status: 'RESERVED', created_at: ago(28) },
  ],
};
