package com.fashionhub;

import java.util.*;

/**
 * ALL price calculation lives here, so the cart page, the checkout page and the final order always agree.
 * The server calculates the money - the browser can never change the price.
 *
 *   total = subtotal - coupon discount - coins used + delivery fee + COD fee
 */
public class Pricing {
    static final int FREE_DELIVERY_ABOVE = 499;
    static final int DELIVERY_FEE = 49;
    static final int COD_FEE = 40;
    static final double MAX_COINS_PERCENT = 0.30;   // coins can pay up to 30% of the bill

    /** items must have the columns: price, mrp, qty */
    public static Map<String, Object> summary(List<Map<String, Object>> items, String couponCode,
                                              boolean useCoins, int userCoins, String paymentMethod) throws Exception {
        double subtotal = 0, mrpTotal = 0;
        int count = 0;
        for (Map<String, Object> it : items) {
            int qty = Util.i(it.get("qty"));
            subtotal += Util.d(it.get("price")) * qty;
            mrpTotal += Util.d(it.get("mrp")) * qty;
            count += qty;
        }

        // ----- coupon -----
        double couponDiscount = 0;
        String appliedCode = null, couponMessage = null;
        if (couponCode != null && !couponCode.isEmpty() && subtotal > 0) {
            Map<String, Object> c = Db.one("SELECT * FROM coupons WHERE code = ? AND active = 1", couponCode.toUpperCase());
            if (c == null) {
                couponMessage = "Invalid coupon code";
            } else if (subtotal < Util.d(c.get("min_amount"))) {
                couponMessage = "Add items worth Rs " + (int) Math.ceil(Util.d(c.get("min_amount")) - subtotal) + " more to use " + c.get("code");
            } else {
                double off = c.get("discount_type").equals("PERCENT") ? subtotal * Util.d(c.get("value")) / 100 : Util.d(c.get("value"));
                couponDiscount = Math.min(off, Util.d(c.get("max_discount")));
                appliedCode = (String) c.get("code");
                couponMessage = c.get("code") + " applied";
            }
        }

        // ----- Hub Coins -----
        int coinsUsed = 0;
        if (useCoins) {
            int maxByRule = (int) Math.floor((subtotal - couponDiscount) * MAX_COINS_PERCENT);
            coinsUsed = Math.max(0, Math.min(userCoins, maxByRule));
        }

        // ----- delivery and COD fee -----
        double deliveryFee = (subtotal == 0 || subtotal >= FREE_DELIVERY_ABOVE) ? 0 : DELIVERY_FEE;
        double codFee = "COD".equals(paymentMethod) && subtotal > 0 ? COD_FEE : 0;

        double total = Util.round(subtotal - couponDiscount - coinsUsed + deliveryFee + codFee);

        Map<String, Object> s = new LinkedHashMap<>();
        s.put("item_count", count);
        s.put("mrp_total", Util.round(mrpTotal));
        s.put("subtotal", Util.round(subtotal));
        s.put("product_savings", Util.round(mrpTotal - subtotal));
        s.put("coupon_code", appliedCode);
        s.put("coupon_message", couponMessage);
        s.put("coupon_discount", Util.round(couponDiscount));
        s.put("coins_available", userCoins);
        s.put("coins_used", coinsUsed);
        s.put("delivery_fee", deliveryFee);
        s.put("cod_fee", codFee);
        s.put("total", total);
        s.put("coins_earned", (int) Math.floor(total / 100));   // 1 coin for every Rs 100 spent
        s.put("free_delivery_left", subtotal >= FREE_DELIVERY_ABOVE ? 0 : Util.round(FREE_DELIVERY_ABOVE - subtotal));
        return s;
    }
}
