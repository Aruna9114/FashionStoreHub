package com.fashionhub;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Small read-only pages of data:
 *   GET /api/home         everything the home page needs in one call
 *   GET /api/categories   all categories
 *   GET /api/coupons      active coupons
 *   GET /api/delivery?pincode=560001   delivery date for a pincode
 */
public class StoreApi implements Api {

    // Photo of a product: the link saved in the database, or the file web/images/products/<id>.jpg
    static final String IMAGE = "COALESCE(p.image_url, CONCAT('images/products/', p.id, '.jpg')) AS image_url";

    // The product columns we send to the browser (discount % is calculated by MySQL)
    static final String PRODUCT_COLUMNS =
            "p.id, p.category_id, c.name AS category_name, p.name, p.brand, p.description, p.price, p.mrp, "
          + "ROUND((p.mrp - p.price) / p.mrp * 100) AS discount_percent, p.stock, p.rating, p.rating_count, "
          + "p.color, p.shape, p.sizes, p.flash_deal, "
          + IMAGE;
    static final String PRODUCT_FROM = " FROM products p JOIN categories c ON c.id = p.category_id ";

    public Object handle(Req r) throws Exception {
        switch (r.parts[0]) {
            case "home":       return home();
            case "categories": return Db.query("SELECT c.*, (SELECT COUNT(*) FROM products WHERE category_id = c.id) AS product_count FROM categories c");
            case "coupons":    return Db.query("SELECT * FROM coupons WHERE active = 1");
            case "delivery":   return delivery(r.q("pincode", ""));
            default: throw new ApiException(404, "Not found");
        }
    }

    private Object home() throws Exception {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("banners", Db.query("SELECT * FROM offers"));
        out.put("categories", Db.query("SELECT * FROM categories"));
        out.put("flash", Db.query("SELECT " + PRODUCT_COLUMNS + PRODUCT_FROM + "WHERE p.flash_deal = 1 ORDER BY discount_percent DESC LIMIT 8"));
        out.put("trending", Db.query("SELECT " + PRODUCT_COLUMNS + PRODUCT_FROM + "ORDER BY p.rating_count DESC LIMIT 8"));
        out.put("newArrivals", Db.query("SELECT " + PRODUCT_COLUMNS + PRODUCT_FROM + "ORDER BY p.id DESC LIMIT 8"));
        out.put("coupons", Db.query("SELECT * FROM coupons WHERE active = 1"));
        return out;
    }

    /** Delivery estimate: today + number of days of the pincode's zone. */
    static Map<String, Object> delivery(String pincode) throws Exception {
        if (!pincode.matches("[1-9]\\d{5}")) throw new ApiException(400, "Enter a valid 6-digit pincode");

        Map<String, Object> zone = Db.one("SELECT * FROM delivery_zones WHERE prefix = ?", pincode.substring(0, 2));
        if (zone == null) zone = Db.one("SELECT * FROM delivery_zones WHERE prefix = '00'");

        int days = Util.i(zone.get("days"));
        LocalDate date = LocalDate.now().plusDays(days);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("pincode", pincode);
        out.put("city", zone.get("city"));
        out.put("days", days);
        out.put("date", date.toString());
        out.put("label", date.format(DateTimeFormatter.ofPattern("EEE, d MMM", Locale.ENGLISH)));
        out.put("express", days <= 2);   // metro cities get "Express delivery"
        return out;
    }
}
