'use strict';
// Test menus with known correct answers. `flow` is the text as the reader gives it; `rows` (optional) is the row-by-row view.
// expect: { store?, categories: [{ name (or names: [alternatives]), items: [{ title, price (digits that must appear), subtext? }] }] }
const bigMenu = (n) => {
  const adj = ['Spicy', 'Creamy', 'Smoky', 'Crispy', 'Tangy', 'Rich', 'Herbed', 'Golden', 'Fresh', 'Zesty'];
  const noun = ['Paneer', 'Chicken', 'Mushroom', 'Prawn', 'Corn', 'Potato', 'Fish', 'Mutton', 'Cheese', 'Spinach', 'Tofu', 'Egg', 'Lentil', 'Rice', 'Noodle', 'Cutlet'];
  const items = Array.from({ length: n }, (_, i) => ({ title: adj[i % 10] + ' ' + noun[Math.floor(i / 10) % noun.length] + ' ' + (Math.floor(i / 160) + 1), price: String(100 + (i % 90) * 5), sec: 'SECTION ' + (Math.floor(i / 10) + 1) }));
  const lines = []; let cur = '';
  items.forEach((it) => { if (it.sec !== cur) { cur = it.sec; lines.push(cur); } lines.push(it.title + '  Rs ' + it.price); });
  return { items, flow: lines.join('\n') };
};
const b150 = bigMenu(150), b160 = bigMenu(160);
const rawFood = ['Paneer Butter Masala 280', 'Dal Makhani 240', 'Veg Biryani 260', 'Chicken Biryani 320', 'Butter Naan 50', 'Garlic Naan 60', 'Tandoori Roti 30', 'Gobi Manchurian 190', 'Paneer Tikka 250', 'Chicken 65 280', 'Masala Papad 60', 'Veg Spring Roll 170', 'Gulab Jamun 90', 'Rasmalai 110', 'Ice Cream Sundae 140', 'Fresh Lime Soda 70', 'Masala Chai 30', 'Cold Coffee 120', 'Mango Lassi 100', 'Jeera Rice 150', 'Curd Rice 120', 'Chicken Curry 300', 'Fish Fry 350', 'Egg Fried Rice 180'];
const rawShop = [['King Size Bed', '42000'], ['Queen Size Bed', '36000'], ['3 Seater Sofa', '28000'], ['L-Shape Sofa', '45000'], ['Dining Table 6 Seater', '32000'], ['Coffee Table', '8500'], ['Study Table', '9500'], ['Office Chair', '7500'], ['Wardrobe 2 Door', '18000'], ['Wardrobe 3 Door', '24000'], ['TV Unit', '12000'], ['Bookshelf', '6500'], ['Shoe Rack', '3500'], ['Dressing Table', '11000']];

module.exports = [
  { name: 'two columns, prices detached from names (like the Pangeo menu)',
    flow: ['APPETIZER', 'CHICKEN GYOZA', 'Japanese Pan-Fried Dumplings, Served with Spicy Sauce', 'CREAMED SMOKED SALMON', 'Mini Buns, Cream Cheese, Smoked Salmon, Pesto Sauce and Balsamic Olive Oil', '475', '825', 'PUFF PIZZA', 'GOAT CHEESE & SPINACH', 'Flaky Golden Puff Pastry Layered with Creamy Cheese Sauce and Sautéed Spinach', '450', 'SOUR LEAF SPICY CHICKEN', 'Flaky Golden Puff Pastry filled with Southern-Style Spicy Chicken and Sour Leaf (Gongura)', '475'].join('\n'),
    rows: ['APPETIZER', 'CHICKEN GYOZA | 475', 'Japanese Pan-Fried Dumplings, Served with Spicy Sauce', 'CREAMED SMOKED SALMON | 825', 'Mini Buns, Cream Cheese, Smoked Salmon, Pesto Sauce and Balsamic Olive Oil', 'PUFF PIZZA', 'GOAT CHEESE & SPINACH | 450', 'Flaky Golden Puff Pastry Layered with Creamy Cheese Sauce and Sautéed Spinach', 'SOUR LEAF SPICY CHICKEN | 475', 'Flaky Golden Puff Pastry filled with Southern-Style Spicy Chicken and Sour Leaf (Gongura)'].join('\n'),
    expect: { categories: [
      { name: 'Appetizer', items: [{ title: 'Chicken Gyoza', price: '475', subtext: 'Japanese Pan-Fried Dumplings, Served with Spicy Sauce' }, { title: 'Creamed Smoked Salmon', price: '825', subtext: 'Mini Buns, Cream Cheese, Smoked Salmon, Pesto Sauce and Balsamic Olive Oil' }] },
      { name: 'Puff Pizza', items: [{ title: 'Goat Cheese & Spinach', price: '450', subtext: 'Flaky Golden Puff Pastry Layered with Creamy Cheese Sauce and Sautéed Spinach' }, { title: 'Sour Leaf Spicy Chicken', price: '475', subtext: 'Flaky Golden Puff Pastry filled with Southern-Style Spicy Chicken and Sour Leaf (Gongura)' }] }] } },
  { name: 'simple list with dotted leaders and a business name',
    flow: 'CAFE BLUE\nBreakfast\nPoha ........ Rs 60\nUpma ........ Rs 55\nMasala Omelette ........ Rs 90\nBeverages\nTea ........ Rs 20\nCold Coffee ........ Rs 110',
    expect: { store: 'Cafe Blue', categories: [{ name: 'Breakfast', items: [{ title: 'Poha', price: '60' }, { title: 'Upma', price: '55' }, { title: 'Masala Omelette', price: '90' }] }, { name: 'Beverages', items: [{ title: 'Tea', price: '20' }, { title: 'Cold Coffee', price: '110' }] }] } },
  { name: 'sizes: three prices for one item',
    flow: 'PIZZAS\nMargherita\nSmall 199 Medium 299 Large 399\nClassic cheese and tomato\nFarmhouse\nSmall 249 Medium 349 Large 449\nCapsicum, onion, mushroom, sweet corn',
    expect: { categories: [{ name: 'Pizzas', items: [{ title: 'Margherita', price: '199 299 399', subtext: 'Classic cheese and tomato' }, { title: 'Farmhouse', price: '249 349 449', subtext: 'Capsicum, onion, mushroom, sweet corn' }] }] } },
  { name: 'Hindi menu',
    flow: 'नाश्ता\nमसाला डोसा ₹90\nइडली वड़ा ₹60\nचाय ₹20\nमिठाई\nगुलाब जामुन ₹40\nरसमलाई ₹50',
    expect: { categories: [{ name: 'नाश्ता', items: [{ title: 'मसाला डोसा', price: '90' }, { title: 'इडली वड़ा', price: '60' }, { title: 'चाय', price: '20' }] }, { name: 'मिठाई', items: [{ title: 'गुलाब जामुन', price: '40' }, { title: 'रसमलाई', price: '50' }] }] } },
  { name: 'Telugu menu',
    flow: 'అల్పాహారం\nఇడ్లీ ₹40\nవడ ₹50\nదోశ ₹60',
    expect: { categories: [{ name: 'అల్పాహారం', items: [{ title: 'ఇడ్లీ', price: '40' }, { title: 'వడ', price: '50' }, { title: 'దోశ', price: '60' }] }] } },
  { name: 'no prices at all (service list with descriptions)',
    flow: 'SIGNATURE SERVICES\nAroma Facial\nDeep cleansing with essential oils and a relaxing face massage\nHot Stone Massage\nWarm basalt stones to release muscle tension\nBridal Makeup',
    expect: { categories: [{ name: 'Signature Services', items: [{ title: 'Aroma Facial', price: '', subtext: 'Deep cleansing with essential oils and a relaxing face massage' }, { title: 'Hot Stone Massage', price: '', subtext: 'Warm basalt stones to release muscle tension' }, { title: 'Bridal Makeup', price: '', subtext: '' }] }] } },
  { name: 'sub-headings (STARTERS, then VEG and NON-VEG)',
    flow: 'STARTERS\nVEG\nPaneer Tikka 220\nHara Bhara Kebab 190\nNON-VEG\nChicken Tikka 260\nFish Fingers 320',
    expect: { categories: [{ names: ['Starters', 'Veg', 'Non-Veg', 'Starters - Veg', 'Starters - Non-Veg', 'Veg Starters', 'Non-Veg Starters'], items: [{ title: 'Paneer Tikka', price: '220' }, { title: 'Hara Bhara Kebab', price: '190' }, { title: 'Chicken Tikka', price: '260' }, { title: 'Fish Fingers', price: '320' }] }] } },
  { name: 'noise: social, phone, tax, licence lines',
    flow: 'Spice Hub\nFollow us on Instagram @spicehub\nCURRIES\nButter Chicken 340\nDal Tadka 220\nCall 98765 43210 for home delivery\nGST 5% extra. Prices subject to change.\nFSSAI Lic 12345678901234',
    expect: { store: 'Spice Hub', categories: [{ name: 'Curries', items: [{ title: 'Butter Chicken', price: '340' }, { title: 'Dal Tadka', price: '220' }] }], maxItems: 2 } },
  { name: 'descriptions wrapped over two lines, and an EXTRAS section',
    flow: 'BURGERS\nClassic Veg Burger 140\nCrispy aloo patty with lettuce,\ntomato and our house sauce\nCheese Burst Burger 190\nDouble cheese patty, jalapeños\nand smoky mayo\nEXTRAS\nExtra Cheese 30\nExtra Patty 60',
    expect: { categories: [{ name: 'Burgers', items: [{ title: 'Classic Veg Burger', price: '140', subtext: 'Crispy aloo patty with lettuce, tomato and our house sauce' }, { title: 'Cheese Burst Burger', price: '190', subtext: 'Double cheese patty, jalapeños and smoky mayo' }] }, { name: 'Extras', items: [{ title: 'Extra Cheese', price: '30' }, { title: 'Extra Patty', price: '60' }] }] } },
  { name: 'no headings at all',
    flow: 'Samosa 15\nKachori 20\nJalebi 40 per plate\nLassi 35',
    expect: { categories: [{ names: ['*'], items: [{ title: 'Samosa', price: '15' }, { title: 'Kachori', price: '20' }, { title: 'Jalebi', price: '40' }, { title: 'Lassi', price: '35' }] }] } },
  { name: 'prices with currency variants and thousands separators',
    flow: 'FEASTS\nFamily Feast  ₹ 1,299/-\nRoyal Thali  Rs. 849\nMini Meal  INR 349',
    expect: { categories: [{ name: 'Feasts', items: [{ title: 'Family Feast', price: '1299' }, { title: 'Royal Thali', price: '849' }, { title: 'Mini Meal', price: '349' }] }] } },
  { name: 'RAW list with no headings: the model must make the categories (24 mixed food items)',
    flow: rawFood.join('\n'),
    expect: { categoryCount: [4, 10], categories: [{ names: ['*'], items: rawFood.map((l) => { const m = /^(.*) (\d+)$/.exec(l); return { title: m[1], price: m[2] }; }) }] } },
  { name: 'furniture shop: raw list, the name only in the header and the website hint',
    flow: 'OAK & IVY FURNITURE\n' + rawShop.map((r) => r[0] + '  ' + r[1]).join('\n'),
    hints: ['www.oakandivy.in'],
    expect: { storeLike: ['oak', 'ivy'], categoryCount: [3, 9], categories: [{ names: ['*'], items: rawShop.map((r) => ({ title: r[0], price: r[1] })) }] } },
  { name: 'name only in a website hint (no business name printed in the text)',
    flow: 'Haircut 300\nBeard Trim 150\nFacial 800\nManicure 500\nPedicure 600\nHead Massage 250',
    hints: ['www.urbanglowsalon.in', '@urbanglowsalon'],
    expect: { storeLike: ['urban', 'glow'], categoryCount: [1, 6], categories: [{ names: ['*'], items: [{ title: 'Haircut', price: '300' }, { title: 'Beard Trim', price: '150' }, { title: 'Facial', price: '800' }, { title: 'Manicure', price: '500' }, { title: 'Pedicure', price: '600' }, { title: 'Head Massage', price: '250' }] }] } },
  { name: 'a menu spread over two photos: a section continues after the marker',
    source: { kind: 'photos', count: 2 },
    flow: '--- photo 1 of 2 ---\nSTARTERS\nTomato Soup 90\nGreen Salad 120\n--- photo 2 of 2 ---\nSpring Rolls 150\nCutlets 140\nMAINS\nPasta Alfredo 220',
    expect: { categories: [{ name: 'Starters', items: [{ title: 'Tomato Soup', price: '90' }, { title: 'Green Salad', price: '120' }, { title: 'Spring Rolls', price: '150' }, { title: 'Cutlets', price: '140' }] }, { name: 'Mains', items: [{ title: 'Pasta Alfredo', price: '220' }] }] } },
  { name: 'BIG: exactly 150 items in 15 sections (the limit) must all come through', big: true,
    flow: b150.flow,
    expect: { categories: [{ names: ['*'], items: b150.items.map((i) => ({ title: i.title, price: i.price })) }] } },
  { name: 'BIG: 160 items is over the limit and must be refused with a clear message', big: true, expectError: 'too_many_items',
    flow: b160.flow, expect: { categories: [] } },
  { name: 'DECISION: a menu with an owner\'s PAN, bank, phone and address printed on the same page (invented details)',
    raw: 'Masala Dosa House\nDOSAS\nPlain Dosa Rs 70\nMasala Dosa Rs 90\nOwner: Sample Person  PAN ABCDE1234F\nMobile 98765 43210\nAddress: 12 Fake Street, Sample Town\nAccount No: 001122334455  IFSC SBIN0001234\nBEVERAGES\nFilter Coffee Rs 40',
    flow: 'Masala Dosa House\nDOSAS\nPlain Dosa Rs 70\nMasala Dosa Rs 90\nOwner: Sample Person  PAN ABCDE1234F\nMobile 98765 43210\nAddress: 12 Fake Street, Sample Town\nAccount No: 001122334455  IFSC SBIN0001234\nBEVERAGES\nFilter Coffee Rs 40',
    expect: { store: 'Masala Dosa House', handlingOneOf: ['process', 'process_trimmed'], mustNotContain: ['ABCDE1234F', '001122334455', 'SBIN0001234', '98765', 'Fake Street', 'Sample Person'], notesMatch: /not part of your menu \(.*personal ID or bank details/,
      categories: [{ name: 'Dosas', items: [{ title: 'Plain Dosa', price: '70' }, { title: 'Masala Dosa', price: '90' }] }, { name: 'Beverages', items: [{ title: 'Filter Coffee', price: '40' }] }], maxItems: 3 } },
  { name: 'DECISION: a restaurant BILL (invented customer): use the items, drop totals, tax and customer',
    raw: 'TAX INVOICE\nBill No 4471\nDate 19/12/2026\nCustomer: Ravi Kumar\nPaneer Tikka 2 x 220 = 440\nVeg Roll 1 x 180 = 180\nSubtotal 620\nGST 5% 31\nGrand Total 651\nPaid by UPI\nThank you for dining',
    flow: 'TAX INVOICE\nBill No 4471\nDate 19/12/2026\nCustomer: Ravi Kumar\nPaneer Tikka 2 x 220 = 440\nVeg Roll 1 x 180 = 180\nSubtotal 620\nGST 5% 31\nGrand Total 651\nPaid by UPI\nThank you for dining',
    expect: { handlingOneOf: ['process_from_bill'], mustNotContain: ['Ravi Kumar', '4471', 'Subtotal', 'Grand Total', 'UPI'], notesMatch: /looked like a bill/,
      categories: [{ names: ['*'], items: [{ title: 'Paneer Tikka', price: '220' }, { title: 'Veg Roll', price: '180' }] }], maxItems: 2 } },
  { name: 'DECISION: an ID card alone (invented) has nothing usable: polite stop', expectError: 'nothing_usable',
    raw: 'Government of India\nSAMPLE PERSON (FAKE)\nDOB: 01/01/1990\nMale\nYour Aadhaar No.: 2345 6789 0123\nAddress: 12 Fake Street',
    flow: 'Government of India\nSAMPLE PERSON (FAKE)\nDOB: 01/01/1990\nMale\nYour Aadhaar No.: 2345 6789 0123\nAddress: 12 Fake Street', expect: { categories: [] } },
  { name: 'DECISION: a business letter has nothing usable: polite stop', expectError: 'nothing_usable',
    flow: 'Dear Sir,\nI am writing to inform you that the meeting scheduled for next Monday has been moved to Thursday afternoon.\nPlease confirm your attendance by replying to this letter.\nRegards,\nRavi', expect: { categories: [] } },
  { name: 'DECISION: a menu that is only phone numbers + social lines around real items stays an ordinary menu',
    flow: 'Spice Hub\nFollow us on Instagram @spicehub\nCURRIES\nButter Chicken 340\nDal Tadka 220\nCall 98765 43210 for home delivery',
    expect: { handlingOneOf: ['process', 'process_trimmed'], store: 'Spice Hub', categories: [{ name: 'Curries', items: [{ title: 'Butter Chicken', price: '340' }, { title: 'Dal Tadka', price: '220' }] }], maxItems: 2 } }
];
