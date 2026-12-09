# Fashion Store Hub

An online fashion store like Meesho, Shopsy and Amazon, with a few extra features of its own.
Built with **Java** (backend), **MySQL** (database), and **HTML + CSS + JavaScript** (website).

## 1. How to run (4 steps)

1. Install **JDK 17 or newer** and **MySQL 8** (or MariaDB). Make sure MySQL is running.
2. Open `db.properties` and put your MySQL username and password.
3. Create the database and sample data (first time only):
   - Windows: `run.bat setup`
   - Mac / Linux: `./run.sh setup`
   (Or import `database/schema.sql` in MySQL Workbench - same result.)
4. Start the website: `run.bat` (Windows) or `./run.sh` (Mac / Linux), then open **http://localhost:8080**

Running `setup` again deletes all data and starts fresh. Use it any time you want a clean demo.

> The `lib` folder has the database driver (`mariadb-java-client.jar`, it talks to MySQL too) and `gson.jar` (JSON).
> If you prefer the official MySQL driver, put `mysql-connector-j-x.jar` in `lib` and delete the mariadb jar. No code change needed.

## 2. Features

| Feature | Where |
|---|---|
| Register and login (password stored as salt + SHA-256 hash, session token) | `login.html`, `register.html`, `AuthApi.java` |
| 10 categories, 45 products, search with live suggestions, price filter, sorting | `products.html`, `ProductApi.java` |
| Product page: sizes, quantity, discount, stock warning, reviews and star rating | `product.html` |
| **Delivery date by pincode** (Express for metro cities) | `StoreApi.delivery()`, table `delivery_zones` |
| Cart with quantity change, free-delivery progress bar | `cart.html`, `CartApi.java` |
| **Offers**: home banners, flash deals with live countdown, 4 coupon codes | `index.html`, `Pricing.java` |
| **5 payment ways**: UPI, Card (Luhn check), Net Banking, Wallets, Cash on Delivery (+Rs 40 fee) | `checkout.html` |
| **Live order tracking**: 5-stage timeline with date, time and location | `track.html`, `OrderApi.java` |
| **Hub Coins** (new feature): 100 welcome coins, earn 1 coin per Rs 100, pay up to 30% with coins | `Pricing.java` |
| Wishlist, recently viewed, dark mode, cancel order, mobile friendly | various |

Test data: coupons `WELCOME10`, `FASHION20`, `FLAT100`, `FESTIVE25`. Test card `4111 1111 1111 1111` (any future date, CVV 123).
Payment is a **demo**: no money moves and card numbers never reach the server.
On the tracking page, the yellow **"Move to next stage (demo)"** button acts like the courier scanning the parcel, so you can show every stage.

## 2b. Adding real product photos

Each product automatically looks for `web/images/products/<product id>.jpg` (1.jpg, 2.jpg ... 45.jpg).
- Open `web/images/products/README.txt` for the full list: file name, category, product name and search words.
- Download free photos (unsplash.com, pexels.com, pixabay.com), save them with those names, and refresh the browser (Ctrl+F5). No code change or restart needed.
- If a photo is missing, the drawn picture is shown, so you can add photos a few at a time.
- To use an internet link instead: `UPDATE products SET image_url = 'https://...jpg' WHERE id = 1;`

## 3. How it works (explain it like this)

```
 Browser (HTML + CSS + JavaScript)
    |   fetch("/api/products")   <- JSON over HTTP
    v
 Java web server (Main.java)  ->  Api classes (AuthApi, ProductApi, CartApi, OrderApi...)
    |   JDBC + SQL (Db.java)
    v
 MySQL database (fashion_store_hub)
```

1. **Main.java** starts Java's built-in web server. URLs starting with `/api/` go to our Java code. Everything else sends the files in `web/`.
2. Each Api class handles one area: it reads the request (`Req.java`), runs SQL (`Db.java`), and returns an object that becomes JSON.
3. The JavaScript in `web/js/` calls the API with `Hub.api(...)` and draws the page. `app.js` is shared by all pages (header, footer, product card).
4. **Login**: on login the server makes a random token, saves it in the `sessions` table and returns it. The browser keeps it in `localStorage` and sends it in the `Authorization` header with every request. `Req.userId()` looks the token up.
5. **Prices are calculated on the server** (`Pricing.java`): `total = subtotal - coupon - coins + delivery + COD fee`. The browser only shows the numbers, so nobody can change a price from the browser.
6. **Placing an order** (`OrderApi.place`) runs in one database *transaction*: save order, save items, reduce stock, clear cart, update coins, add the first tracking event. If any step fails everything is rolled back.
7. **Tracking**: each stage is a row in `order_tracking`. The page draws the 5-step timeline from those rows.

## 4. Folder map

```
FashionStoreHub/
  db.properties         database login + port
  run.bat / run.sh      compile and start
  database/schema.sql   all tables + sample data
  lib/                  2 jar files (DB driver, Gson)
  src/com/fashionhub/
    Main.java           START HERE: web server + router + file serving
    Db.java             database helper (JDBC)
    Req.java, Api.java  request object and the interface every API implements
    AuthApi.java        register, login, logout
    ProductApi.java     list, search, filter, detail, reviews
    StoreApi.java       home data, categories, coupons, delivery date
    CartApi.java        cart
    Pricing.java        all money calculation
    WishlistApi.java    wishlist
    OrderApi.java       place order, list, tracking, cancel
  web/
    css/style.css       all styling (colours are variables at the top)
    js/app.js           shared code    js/<page>.js   one file per page
    *.html              the pages
```

## 5. Questions you may be asked

- **Why Java's built-in server and not Spring / Servlets?** To keep every line visible. The same ideas (routing, JSON, JDBC) are what Spring does for you.
- **How do you stop SQL injection?** Every query uses `PreparedStatement` with `?` placeholders (`Db.java`). Sorting uses a fixed list.
- **How are passwords protected?** Random salt + SHA-256 hash (`Util.hash`). In a real production site you would use bcrypt.
- **What is a transaction and why use it?** All order steps succeed together or none are saved (`c.commit()` / `c.rollback()`).
- **How is delivery time found?** First 2 digits of the pincode -> row in `delivery_zones` -> number of days -> today + days.
- **What would you add next?** Admin panel, real payment gateway (Razorpay), email/SMS, real product photos (`image_url` column is ready).
