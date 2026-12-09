-- =====================================================================
--  Fashion Store Hub - MySQL database
--  Run this file once. It creates the database, all tables and sample data.
--  Re-running it RESETS everything (tables are dropped and created again).
-- =====================================================================
CREATE DATABASE IF NOT EXISTS fashion_store_hub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fashion_store_hub;

DROP TABLE IF EXISTS order_tracking;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS wishlist;
DROP TABLE IF EXISTS cart;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS offers;
DROP TABLE IF EXISTS coupons;
DROP TABLE IF EXISTS delivery_zones;

-- Customers. Passwords are never stored as plain text: we store salt + SHA-256 hash.
-- "coins" are Hub Coins (our reward points): 1 coin = Rs 1 discount.
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  phone VARCHAR(15) NOT NULL,
  salt VARCHAR(32) NOT NULL,
  password_hash VARCHAR(64) NOT NULL,
  coins INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- A login session: the browser keeps the token and sends it with every request.
CREATE TABLE sessions (
  token VARCHAR(40) PRIMARY KEY,
  user_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  icon VARCHAR(10) NOT NULL
);

-- "shape" + "color" are used by the website to draw a product picture without image files.
-- If you have real photos, put the link in image_url and the site will show the photo instead.
CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  brand VARCHAR(60) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  mrp DECIMAL(10,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  rating DECIMAL(2,1) NOT NULL DEFAULT 4.0,
  rating_count INT NOT NULL DEFAULT 0,
  color VARCHAR(10) NOT NULL,
  shape VARCHAR(20) NOT NULL,
  sizes VARCHAR(80) NOT NULL,
  image_url VARCHAR(255) NULL,
  flash_deal TINYINT NOT NULL DEFAULT 0,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- Home page banners
CREATE TABLE offers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(80) NOT NULL,
  subtitle VARCHAR(160) NOT NULL,
  button_text VARCHAR(40) NOT NULL,
  color1 VARCHAR(10) NOT NULL,
  color2 VARCHAR(10) NOT NULL,
  category_id INT NULL
);

CREATE TABLE coupons (
  code VARCHAR(20) PRIMARY KEY,
  description VARCHAR(160) NOT NULL,
  discount_type VARCHAR(10) NOT NULL,   -- PERCENT or FLAT
  value INT NOT NULL,
  min_amount INT NOT NULL,
  max_discount INT NOT NULL,
  active TINYINT NOT NULL DEFAULT 1
);

-- Delivery time by pincode: the first 2 digits of a pincode decide the city/zone.
-- Row '00' is the default used when a pincode prefix is not in the table.
CREATE TABLE delivery_zones (
  prefix VARCHAR(2) PRIMARY KEY,
  city VARCHAR(60) NOT NULL,
  days INT NOT NULL
);

CREATE TABLE cart (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  size VARCHAR(20) NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  UNIQUE KEY one_row_per_item (user_id, product_id, size),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE wishlist (
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  PRIMARY KEY (user_id, product_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  user_id INT NOT NULL,
  rating INT NOT NULL,
  comment VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_review_per_user (product_id, user_id),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- status_step: 0 = Cancelled, 1 = Order Placed, 2 = Packed, 3 = Shipped, 4 = Out for Delivery, 5 = Delivered
CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  coupon_code VARCHAR(20) NULL,
  coupon_discount DECIMAL(10,2) NOT NULL DEFAULT 0,
  coins_used INT NOT NULL DEFAULT 0,
  delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
  cod_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
  total DECIMAL(10,2) NOT NULL,
  coins_earned INT NOT NULL DEFAULT 0,
  payment_method VARCHAR(20) NOT NULL,
  payment_detail VARCHAR(80) NULL,
  payment_status VARCHAR(30) NOT NULL,
  transaction_id VARCHAR(30) NULL,
  ship_name VARCHAR(80) NOT NULL,
  ship_phone VARCHAR(15) NOT NULL,
  ship_address VARCHAR(255) NOT NULL,
  ship_city VARCHAR(60) NOT NULL,
  ship_state VARCHAR(60) NOT NULL,
  ship_pincode VARCHAR(6) NOT NULL,
  status_step INT NOT NULL DEFAULT 1,
  expected_delivery DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
) AUTO_INCREMENT = 100001;

-- A copy of name/price at the time of purchase, so old orders never change.
CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  qty INT NOT NULL,
  size VARCHAR(20) NOT NULL,
  color VARCHAR(10) NOT NULL,
  shape VARCHAR(20) NOT NULL,
  image_url VARCHAR(255) NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- Each row is one event on the delivery timeline (what the tracking page shows).
CREATE TABLE order_tracking (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  step INT NOT NULL,
  title VARCHAR(40) NOT NULL,
  note VARCHAR(160) NOT NULL,
  location VARCHAR(100) NOT NULL,
  event_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);


-- ---------- SEED DATA ----------

INSERT INTO categories (id, name, icon) VALUES
(1,'Men''s Wear','👔'),
(2,'Women''s Wear','👗'),
(3,'Kids','🧸'),
(4,'Ethnic Wear','🥻'),
(5,'Footwear','👟'),
(6,'Bags','👜'),
(7,'Watches','⌚'),
(8,'Jewellery','💍'),
(9,'Sportswear','🏃'),
(10,'Accessories','🕶️');

INSERT INTO products (category_id, name, brand, description, price, mrp, stock, rating, rating_count, color, shape, sizes, flash_deal) VALUES
(1,'Classic Cotton Round-Neck T-Shirt','UrbanNest','Classic Cotton Round-Neck T-Shirt by UrbanNest. Soft, durable and made for everyday style. Easy 7-day returns.',299,799,31,4.1,1355,'#2f6fed','tshirt','S,M,L,XL,XXL',1),
(1,'Slim Fit Oxford Shirt','StyleCraft','Slim Fit Oxford Shirt by StyleCraft. Soft, durable and made for everyday style. Easy 7-day returns.',699,1599,58,4.5,713,'#7aa7d9','shirt','S,M,L,XL,XXL',0),
(1,'Stretch Skinny Jeans','DenimDen','Stretch Skinny Jeans by DenimDen. Soft, durable and made for everyday style. Easy 7-day returns.',899,1999,43,4.3,3115,'#1e3a8a','jeans','28,30,32,34,36',0),
(1,'Bomber Jacket','UrbanNest','Bomber Jacket by UrbanNest. Soft, durable and made for everyday style. Easy 7-day returns.',1299,2999,19,3.9,4276,'#3f4a3c','jacket','S,M,L,XL,XXL',1),
(1,'Printed Polo T-Shirt','StyleCraft','Printed Polo T-Shirt by StyleCraft. Soft, durable and made for everyday style. Easy 7-day returns.',449,999,32,3.8,3672,'#e07a1f','tshirt','S,M,L,XL,XXL',0),
(2,'Floral Midi Dress','BloomLane','Floral Midi Dress by BloomLane. Soft, durable and made for everyday style. Easy 7-day returns.',799,1899,41,3.9,863,'#e75480','dress','XS,S,M,L,XL',1),
(2,'High-Waist Mom Jeans','DenimDen','High-Waist Mom Jeans by DenimDen. Soft, durable and made for everyday style. Easy 7-day returns.',849,1899,13,4.2,4752,'#6b8fc9','jeans','26,28,30,32',0),
(2,'Ribbed Crop Top','BloomLane','Ribbed Crop Top by BloomLane. Soft, durable and made for everyday style. Easy 7-day returns.',249,599,42,4.7,626,'#f4a6c0','tshirt','XS,S,M,L,XL',1),
(2,'Satin Party Gown','Velvet & Co','Satin Party Gown by Velvet & Co. Soft, durable and made for everyday style. Easy 7-day returns.',1599,3999,20,4.4,526,'#7b1e3a','dress','XS,S,M,L,XL',0),
(2,'Oversized Hoodie','BloomLane','Oversized Hoodie by BloomLane. Soft, durable and made for everyday style. Easy 7-day returns.',999,2199,24,3.8,1210,'#b8a1e3','jacket','XS,S,M,L,XL',0),
(3,'Cartoon Print Tee','KidoKraft','Cartoon Print Tee by KidoKraft. Soft, durable and made for everyday style. Easy 7-day returns.',199,499,13,4.2,4549,'#ffd166','tshirt','2-3Y,4-5Y,6-7Y,8-9Y',1),
(3,'Party Frock','KidoKraft','Party Frock by KidoKraft. Soft, durable and made for everyday style. Easy 7-day returns.',599,1299,58,4.4,4709,'#ff8fab','dress','2-3Y,4-5Y,6-7Y,8-9Y',0),
(3,'Denim Dungaree','KidoKraft','Denim Dungaree by KidoKraft. Soft, durable and made for everyday style. Easy 7-day returns.',699,1499,43,4.5,964,'#4d8fd6','jeans','2-3Y,4-5Y,6-7Y,8-9Y',0),
(3,'Hooded Jacket','KidoKraft','Hooded Jacket by KidoKraft. Soft, durable and made for everyday style. Easy 7-day returns.',749,1599,29,4.4,1659,'#06d6a0','jacket','2-3Y,4-5Y,6-7Y,8-9Y',0),
(3,'Kids Sports Shoes','StrideX','Kids Sports Shoes by StrideX. Soft, durable and made for everyday style. Easy 7-day returns.',549,1199,42,3.9,634,'#ef476f','shoe','UK 1,UK 2,UK 3,UK 4',1),
(4,'Cotton Kurta Set','Desi Threads','Cotton Kurta Set by Desi Threads. Soft, durable and made for everyday style. Easy 7-day returns.',899,2199,37,3.9,1807,'#c0392b','kurta','S,M,L,XL,XXL',1),
(4,'Banarasi Silk Saree','Desi Threads','Banarasi Silk Saree by Desi Threads. Soft, durable and made for everyday style. Easy 7-day returns.',1899,4999,55,4.5,3622,'#8e1b5a','dress','Free Size',0),
(4,'Anarkali Gown','Desi Threads','Anarkali Gown by Desi Threads. Soft, durable and made for everyday style. Easy 7-day returns.',1499,3499,29,4.1,3832,'#2a9d8f','dress','XS,S,M,L,XL',0),
(4,'Nehru Jacket','Desi Threads','Nehru Jacket by Desi Threads. Soft, durable and made for everyday style. Easy 7-day returns.',1199,2799,50,4.1,1592,'#264653','jacket','S,M,L,XL,XXL',0),
(4,'Palazzo Kurti Set','Desi Threads','Palazzo Kurti Set by Desi Threads. Soft, durable and made for everyday style. Easy 7-day returns.',799,1799,42,4.6,790,'#e9c46a','kurta','XS,S,M,L,XL',1),
(5,'Running Sneakers','StrideX','Running Sneakers by StrideX. Soft, durable and made for everyday style. Easy 7-day returns.',1299,2999,27,4.1,4175,'#ef233c','shoe','UK 6,UK 7,UK 8,UK 9,UK 10',1),
(5,'Casual Canvas Shoes','StrideX','Casual Canvas Shoes by StrideX. Soft, durable and made for everyday style. Easy 7-day returns.',699,1499,44,4.5,2478,'#adb5bd','shoe','UK 6,UK 7,UK 8,UK 9,UK 10',0),
(5,'Women''s Block Heels','StrideX','Women''s Block Heels by StrideX. Soft, durable and made for everyday style. Easy 7-day returns.',899,1999,38,4.8,1087,'#d6336c','shoe','UK 3,UK 4,UK 5,UK 6,UK 7',0),
(5,'Leather Formal Shoes','StrideX','Leather Formal Shoes by StrideX. Soft, durable and made for everyday style. Easy 7-day returns.',1499,3299,15,4.2,2922,'#6f4e37','shoe','UK 6,UK 7,UK 8,UK 9,UK 10',0),
(5,'Comfy Slides','StrideX','Comfy Slides by StrideX. Soft, durable and made for everyday style. Easy 7-day returns.',299,699,8,4.7,3574,'#00b4d8','shoe','UK 6,UK 7,UK 8,UK 9,UK 10',1),
(6,'Laptop Backpack','CarryAll','Laptop Backpack by CarryAll. Soft, durable and made for everyday style. Easy 7-day returns.',899,1999,54,4.8,755,'#264653','bag','Free Size',0),
(6,'Women''s Sling Bag','CarryAll','Women''s Sling Bag by CarryAll. Soft, durable and made for everyday style. Easy 7-day returns.',599,1499,27,4.4,2690,'#e56b6f','bag','Free Size',1),
(6,'Travel Duffel Bag','CarryAll','Travel Duffel Bag by CarryAll. Soft, durable and made for everyday style. Easy 7-day returns.',1199,2599,43,4.5,4188,'#6d6875','bag','Free Size',0),
(6,'Canvas Tote Bag','CarryAll','Canvas Tote Bag by CarryAll. Soft, durable and made for everyday style. Easy 7-day returns.',349,899,59,4.6,683,'#d4a373','bag','Free Size',0),
(7,'Analog Chrono Watch','TimeLux','Analog Chrono Watch by TimeLux. Soft, durable and made for everyday style. Easy 7-day returns.',1499,3999,36,3.9,2331,'#b08d57','watch','Free Size',0),
(7,'Digital Sports Watch','TimeLux','Digital Sports Watch by TimeLux. Soft, durable and made for everyday style. Easy 7-day returns.',999,2499,9,4.5,652,'#2b2d42','watch','Free Size',1),
(7,'Rose Gold Ladies Watch','TimeLux','Rose Gold Ladies Watch by TimeLux. Soft, durable and made for everyday style. Easy 7-day returns.',1299,3299,47,4.5,2656,'#e5989b','watch','Free Size',0),
(7,'Smart Fitness Band','TimeLux','Smart Fitness Band by TimeLux. Soft, durable and made for everyday style. Easy 7-day returns.',1999,4999,24,4.4,3770,'#3a86ff','watch','Free Size',0),
(8,'Layered Gold Necklace','GlamGold','Layered Gold Necklace by GlamGold. Soft, durable and made for everyday style. Easy 7-day returns.',499,1299,7,4.5,2962,'#d4af37','jewel','Free Size',1),
(8,'Pearl Drop Earrings','GlamGold','Pearl Drop Earrings by GlamGold. Soft, durable and made for everyday style. Easy 7-day returns.',349,899,16,4.7,3031,'#e8d5c0','jewel','Free Size',0),
(8,'Silver Charm Bracelet','GlamGold','Silver Charm Bracelet by GlamGold. Soft, durable and made for everyday style. Easy 7-day returns.',449,1099,9,4.4,4164,'#adb5bd','jewel','Free Size',0),
(8,'Kundan Choker Set','GlamGold','Kundan Choker Set by GlamGold. Soft, durable and made for everyday style. Easy 7-day returns.',899,2499,14,4.0,2474,'#c9184a','jewel','Free Size',0),
(9,'Dry-Fit Gym Tee','FitPulse','Dry-Fit Gym Tee by FitPulse. Soft, durable and made for everyday style. Easy 7-day returns.',399,999,31,4.5,3379,'#00c2a8','tshirt','S,M,L,XL,XXL',1),
(9,'Comfort Track Pants','FitPulse','Comfort Track Pants by FitPulse. Soft, durable and made for everyday style. Easy 7-day returns.',599,1399,11,4.7,4187,'#343a40','jeans','S,M,L,XL,XXL',0),
(9,'Zip Training Jacket','FitPulse','Zip Training Jacket by FitPulse. Soft, durable and made for everyday style. Easy 7-day returns.',1099,2499,41,4.0,3410,'#ff6b35','jacket','S,M,L,XL,XXL',0),
(9,'Yoga Leggings','FitPulse','Yoga Leggings by FitPulse. Soft, durable and made for everyday style. Easy 7-day returns.',549,1299,58,4.1,1241,'#7209b7','jeans','XS,S,M,L,XL',0),
(10,'Aviator Sunglasses','ShadeHub','Aviator Sunglasses by ShadeHub. Soft, durable and made for everyday style. Easy 7-day returns.',499,1299,23,4.2,4627,'#3a3a3a','glasses','Free Size',0),
(10,'Wayfarer Sunglasses','ShadeHub','Wayfarer Sunglasses by ShadeHub. Soft, durable and made for everyday style. Easy 7-day returns.',449,1199,49,4.5,3059,'#8d5524','glasses','Free Size',1),
(10,'Baseball Cap','ShadeHub','Baseball Cap by ShadeHub. Soft, durable and made for everyday style. Easy 7-day returns.',249,599,15,4.7,2010,'#1d3557','cap','Free Size',0),
(10,'Winter Beanie','ShadeHub','Winter Beanie by ShadeHub. Soft, durable and made for everyday style. Easy 7-day returns.',199,499,20,3.9,1359,'#e63946','cap','Free Size',0);


INSERT INTO offers (title, subtitle, button_text, color1, color2, category_id) VALUES
('End of Season Sale','Up to 70% off on men and women fashion','Shop the sale','#2b1055','#e8336d',NULL),
('Festive Ethnic Edit','Kurtas, sarees and gowns from Rs 799','Shop ethnic wear','#7b1e3a','#ffb000',4),
('Footwear Fiesta','Sneakers, heels and slides from Rs 299','Shop footwear','#0b3d91','#12b886',5),
('Little Stars','Kids fashion starting at just Rs 199','Shop kids wear','#ff6b35','#ffb000',3);

INSERT INTO coupons (code, description, discount_type, value, min_amount, max_discount) VALUES
('WELCOME10','10% off on your order (max Rs 150)','PERCENT',10,299,150),
('FASHION20','20% off on orders above Rs 999 (max Rs 300)','PERCENT',20,999,300),
('FLAT100','Flat Rs 100 off on orders above Rs 799','FLAT',100,799,100),
('FESTIVE25','25% off on orders above Rs 1999 (max Rs 500)','PERCENT',25,1999,500);

INSERT INTO delivery_zones (prefix, city, days) VALUES
('00','Your area',5),
('56','Bengaluru',2),('11','Delhi',2),('40','Mumbai',2),('60','Chennai',2),('50','Hyderabad',2),
('70','Kolkata',3),('41','Pune',3),('38','Ahmedabad',3),('30','Jaipur',3),
('68','Kochi',4),('22','Lucknow',4),('14','Chandigarh',4),('75','Bhubaneswar',4);
