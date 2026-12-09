package com.fashionhub;

import java.util.*;

/**
 * Shopping cart (login needed):
 *   GET    /api/cart?coupon=CODE&coins=1&pay=COD   items + price summary
 *   POST   /api/cart                               add item  {product_id, size, qty}
 *   PUT    /api/cart/5                             change quantity  {qty}
 *   DELETE /api/cart/5                             remove item
 */
public class CartApi implements Api {

    /** The cart rows of one user together with the product details. */
    static List<Map<String, Object>> items(int userId) throws Exception {
        return Db.query("SELECT c.id, c.product_id, c.size, c.qty, p.name, p.brand, p.price, p.mrp, p.stock, p.color, p.shape, " + StoreApi.IMAGE + ", "
                + "ROUND((p.mrp - p.price) / p.mrp * 100) AS discount_percent "
                + "FROM cart c JOIN products p ON p.id = c.product_id WHERE c.user_id = ? ORDER BY c.id DESC", userId);
    }

    public Object handle(Req r) throws Exception {
        int userId = r.userId();

        switch (r.method) {
            case "POST": {
                int productId = r.num("product_id", 0), qty = Math.max(1, r.num("qty", 1));
                String size = r.str("size");
                Map<String, Object> p = Db.one("SELECT stock FROM products WHERE id = ?", productId);
                if (p == null) throw new ApiException(404, "Product not found");
                if (size == null || size.isEmpty()) throw new ApiException(400, "Please select a size");
                if (Util.i(p.get("stock")) < 1) throw new ApiException(400, "Sorry, this item is out of stock");
                // If the same product+size is already in the cart, just increase the quantity (max 10)
                Db.update("INSERT INTO cart (user_id, product_id, size, qty) VALUES (?,?,?,?) "
                        + "ON DUPLICATE KEY UPDATE qty = LEAST(qty + VALUES(qty), 10)", userId, productId, size, Math.min(qty, 10));
                return Map.of("ok", true);
            }
            case "PUT": {
                int cartId = Integer.parseInt(r.parts[1]);
                int qty = r.num("qty", 1);
                if (qty < 1) Db.update("DELETE FROM cart WHERE id = ? AND user_id = ?", cartId, userId);
                else Db.update("UPDATE cart SET qty = ? WHERE id = ? AND user_id = ?", Math.min(qty, 10), cartId, userId);
                return Map.of("ok", true);
            }
            case "DELETE":
                Db.update("DELETE FROM cart WHERE id = ? AND user_id = ?", Integer.parseInt(r.parts[1]), userId);
                return Map.of("ok", true);
            default: { // GET
                List<Map<String, Object>> items = items(userId);
                int coins = Util.i(Util.publicUser(userId).get("coins"));
                Map<String, Object> out = new LinkedHashMap<>();
                out.put("items", items);
                out.put("summary", Pricing.summary(items, r.q("coupon", null), r.q("coins", "0").equals("1"), coins, r.q("pay", "")));
                return out;
            }
        }
    }
}
