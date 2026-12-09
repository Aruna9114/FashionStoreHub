package com.fashionhub;

import java.util.*;

/**
 * Products:
 *   GET  /api/products?category=1&q=shirt&sort=price_asc&min=200&max=1000&flash=1&limit=20
 *   GET  /api/products/12                 one product with reviews and similar products
 *   POST /api/products/12/reviews         add a review (login needed)
 */
public class ProductApi implements Api {

    public Object handle(Req r) throws Exception {
        if (r.parts.length == 1) return list(r);
        if (!Req.isNumber(r.parts[1])) throw new ApiException(404, "Not found");
        int id = Integer.parseInt(r.parts[1]);

        if (r.parts.length == 3 && r.parts[2].equals("reviews") && r.method.equals("POST")) return addReview(r, id);
        return detail(id);
    }

    private Object list(Req r) throws Exception {
        StringBuilder sql = new StringBuilder("SELECT " + StoreApi.PRODUCT_COLUMNS + StoreApi.PRODUCT_FROM + "WHERE 1=1 ");
        List<Object> args = new ArrayList<>();

        // Build the WHERE part step by step - only for the filters the user actually chose
        if (Req.isNumber(r.q("category", ""))) { sql.append("AND p.category_id = ? "); args.add(Integer.parseInt(r.query.get("category"))); }
        if (!r.q("q", "").isEmpty()) {
            sql.append("AND (p.name LIKE ? OR p.brand LIKE ? OR c.name LIKE ?) ");
            String like = "%" + r.query.get("q") + "%";
            args.add(like); args.add(like); args.add(like);
        }
        if (Req.isNumber(r.q("min", ""))) { sql.append("AND p.price >= ? "); args.add(Integer.parseInt(r.query.get("min"))); }
        if (Req.isNumber(r.q("max", ""))) { sql.append("AND p.price <= ? "); args.add(Integer.parseInt(r.query.get("max"))); }
        if (r.q("flash", "").equals("1")) sql.append("AND p.flash_deal = 1 ");

        // ORDER BY comes from a fixed list (never copy user text into SQL directly)
        String order;
        switch (r.q("sort", "popular")) {
            case "price_asc":  order = "p.price ASC"; break;
            case "price_desc": order = "p.price DESC"; break;
            case "rating":     order = "p.rating DESC"; break;
            case "discount":   order = "discount_percent DESC"; break;
            case "new":        order = "p.id DESC"; break;
            default:           order = "p.rating_count DESC";
        }
        sql.append("ORDER BY ").append(order);

        int limit = Req.isNumber(r.q("limit", "")) ? Math.min(Integer.parseInt(r.query.get("limit")), 100) : 60;
        sql.append(" LIMIT ").append(limit);
        return Db.query(sql.toString(), args.toArray());
    }

    private Object detail(int id) throws Exception {
        Map<String, Object> p = Db.one("SELECT " + StoreApi.PRODUCT_COLUMNS + StoreApi.PRODUCT_FROM + "WHERE p.id = ?", id);
        if (p == null) throw new ApiException(404, "Product not found");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("product", p);
        out.put("reviews", Db.query("SELECT r.rating, r.comment, r.created_at, u.name FROM reviews r JOIN users u ON u.id = r.user_id "
                + "WHERE r.product_id = ? ORDER BY r.id DESC", id));
        out.put("similar", Db.query("SELECT " + StoreApi.PRODUCT_COLUMNS + StoreApi.PRODUCT_FROM
                + "WHERE p.category_id = ? AND p.id <> ? ORDER BY p.rating DESC LIMIT 4", p.get("category_id"), id));
        return out;
    }

    private Object addReview(Req r, int productId) throws Exception {
        int userId = r.userId();
        int rating = r.num("rating", 0);
        String comment = r.str("comment");
        if (rating < 1 || rating > 5) throw new ApiException(400, "Choose a star rating from 1 to 5");
        if (comment == null || comment.length() < 3) throw new ApiException(400, "Write a short review");
        if (comment.length() > 500) comment = comment.substring(0, 500);
        if (Db.one("SELECT id FROM reviews WHERE product_id = ? AND user_id = ?", productId, userId) != null)
            throw new ApiException(409, "You have already reviewed this product");

        Db.insert("INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?,?,?,?)", productId, userId, rating, comment);
        // Update the product's average rating: (old average x old count + new rating) / (count + 1)
        Db.update("UPDATE products SET rating = ROUND((rating * rating_count + ?) / (rating_count + 1), 1), "
                + "rating_count = rating_count + 1 WHERE id = ?", rating, productId);
        return Map.of("ok", true);
    }
}
