package com.fashionhub;

import java.util.*;

/**
 * Wishlist (login needed):
 *   GET  /api/wishlist       the saved products
 *   POST /api/wishlist/12    add the product, or remove it if it is already there (a toggle)
 */
public class WishlistApi implements Api {

    public Object handle(Req r) throws Exception {
        int userId = r.userId();

        if (r.method.equals("POST") && r.parts.length > 1) {
            int productId = Integer.parseInt(r.parts[1]);
            boolean removed = Db.update("DELETE FROM wishlist WHERE user_id = ? AND product_id = ?", userId, productId) > 0;
            if (!removed) Db.update("INSERT INTO wishlist (user_id, product_id) VALUES (?,?)", userId, productId);
            return Map.of("wishlisted", !removed);
        }

        List<Map<String, Object>> items = Db.query("SELECT " + StoreApi.PRODUCT_COLUMNS + StoreApi.PRODUCT_FROM
                + "JOIN wishlist w ON w.product_id = p.id WHERE w.user_id = ?", userId);
        List<Object> ids = new ArrayList<>();
        for (Map<String, Object> it : items) ids.add(it.get("id"));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("ids", ids);
        return out;
    }
}
