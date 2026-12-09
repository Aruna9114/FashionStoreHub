package com.fashionhub;

import java.sql.Connection;
import java.time.LocalDate;
import java.util.*;

/**
 * Orders, payment and delivery tracking (login needed):
 *   POST /api/orders                 place an order from the cart
 *   GET  /api/orders                 my orders
 *   GET  /api/orders/100001          one order with items and tracking timeline
 *   POST /api/orders/100001/advance  DEMO: move the order to the next delivery stage
 *   POST /api/orders/100001/cancel   cancel (only before the order is shipped)
 */
public class OrderApi implements Api {

    // The 5 stages of delivery. Index + 1 = status_step in the database.
    static final String[] STEPS = {"Order Placed", "Packed", "Shipped", "Out for Delivery", "Delivered"};
    static final List<String> PAYMENTS = List.of("UPI", "CARD", "NETBANKING", "WALLET", "COD");

    public Object handle(Req r) throws Exception {
        int userId = r.userId();

        if (r.parts.length == 1) return r.method.equals("POST") ? place(r, userId) : myOrders(userId);

        int orderId = Integer.parseInt(r.parts[1]);
        if (r.parts.length == 3 && r.method.equals("POST")) {
            if (r.parts[2].equals("advance")) return advance(orderId, userId);
            if (r.parts[2].equals("cancel")) return cancel(orderId, userId);
        }
        return detail(orderId, userId);
    }

    // ------------------------------------------------------------------ PLACE ORDER
    private Object place(Req r, int userId) throws Exception {
        // 1. Check the address
        String name = r.str("name"), phone = r.str("phone"), address = r.str("address");
        String city = r.str("city"), state = r.str("state"), pincode = r.str("pincode");
        if (name == null || name.length() < 2) throw new ApiException(400, "Enter the receiver's name");
        if (phone == null || !phone.matches("[6-9]\\d{9}")) throw new ApiException(400, "Enter a valid 10-digit mobile number");
        if (address == null || address.length() < 5) throw new ApiException(400, "Enter your full address");
        if (city == null || city.isEmpty() || state == null || state.isEmpty()) throw new ApiException(400, "Enter city and state");
        if (pincode == null || !pincode.matches("[1-9]\\d{5}")) throw new ApiException(400, "Enter a valid 6-digit pincode");

        // 2. Check the payment method
        String pay = r.str("payment_method");
        String payDetail = r.str("payment_detail");
        if (pay == null || !PAYMENTS.contains(pay)) throw new ApiException(400, "Choose a payment method");
        if (!pay.equals("COD") && (payDetail == null || payDetail.isEmpty())) throw new ApiException(400, "Enter your payment details");

        // 3. Read the cart
        List<Map<String, Object>> items = CartApi.items(userId);
        if (items.isEmpty()) throw new ApiException(400, "Your cart is empty");
        for (Map<String, Object> it : items) {
            if (Util.i(it.get("stock")) < Util.i(it.get("qty")))
                throw new ApiException(400, "Only " + it.get("stock") + " left of " + it.get("name") + ". Please update your cart.");
        }

        int coins = Util.i(Util.publicUser(userId).get("coins"));
        boolean useCoins = r.num("use_coins", 0) == 1;
        Map<String, Object> s = Pricing.summary(items, r.str("coupon"), useCoins, coins, pay);
        Map<String, Object> zone = StoreApi.delivery(pincode);
        boolean cod = pay.equals("COD");
        String txn = cod ? null : "TXN" + (System.currentTimeMillis() % 1000000000L);

        // 4. Save everything in ONE transaction: either all steps succeed or nothing is saved
        try (Connection c = Db.open()) {
            c.setAutoCommit(false);
            try {
                long orderId = Db.insert(c, "INSERT INTO orders (user_id, subtotal, coupon_code, coupon_discount, coins_used, delivery_fee, cod_fee, total, "
                                + "coins_earned, payment_method, payment_detail, payment_status, transaction_id, ship_name, ship_phone, ship_address, "
                                + "ship_city, ship_state, ship_pincode, status_step, expected_delivery) "
                                + "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)",
                        userId, s.get("subtotal"), s.get("coupon_code"), s.get("coupon_discount"), s.get("coins_used"), s.get("delivery_fee"),
                        s.get("cod_fee"), s.get("total"), s.get("coins_earned"), pay, payDetail, cod ? "Pay on delivery" : "Paid", txn,
                        name, phone, address, city, state, pincode, java.sql.Date.valueOf((String) zone.get("date")));

                for (Map<String, Object> it : items) {
                    Db.insert(c, "INSERT INTO order_items (order_id, product_id, name, price, qty, size, color, shape, image_url) VALUES (?,?,?,?,?,?,?,?,?)",
                            orderId, it.get("product_id"), it.get("name"), it.get("price"), it.get("qty"), it.get("size"), it.get("color"), it.get("shape"), it.get("image_url"));
                    Db.update(c, "UPDATE products SET stock = stock - ? WHERE id = ?", it.get("qty"), it.get("product_id"));
                }
                Db.update(c, "DELETE FROM cart WHERE user_id = ?", userId);
                Db.update(c, "UPDATE users SET coins = coins - ? + ? WHERE id = ?", s.get("coins_used"), s.get("coins_earned"), userId);
                addEvent(c, orderId, 1, "We have received your order. " + (cod ? "Please keep cash ready." : "Payment received."), city);

                c.commit();
                Map<String, Object> out = new LinkedHashMap<>();
                out.put("order_id", orderId);
                out.put("total", s.get("total"));
                return out;
            } catch (Exception e) {
                c.rollback();        // something failed: undo everything
                throw e;
            }
        }
    }

    // ------------------------------------------------------------------ LIST + DETAIL
    private Object myOrders(int userId) throws Exception {
        List<Map<String, Object>> orders = Db.query("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC", userId);
        for (Map<String, Object> o : orders) {
            decorate(o);
            o.put("items", Db.query("SELECT * FROM order_items WHERE order_id = ?", o.get("id")));
        }
        return orders;
    }

    private Object detail(int orderId, int userId) throws Exception {
        Map<String, Object> o = Db.one("SELECT * FROM orders WHERE id = ? AND user_id = ?", orderId, userId);
        if (o == null) throw new ApiException(404, "Order not found");
        decorate(o);
        o.put("items", Db.query("SELECT * FROM order_items WHERE order_id = ?", orderId));
        o.put("tracking", Db.query("SELECT * FROM order_tracking WHERE order_id = ? ORDER BY step, id", orderId));
        o.put("steps", STEPS);
        return o;
    }

    /** Add the readable status name to an order row. */
    private void decorate(Map<String, Object> o) {
        int step = Util.i(o.get("status_step"));
        o.put("status", step == 0 ? "Cancelled" : STEPS[step - 1]);
    }

    // ------------------------------------------------------------------ TRACKING
    private Object advance(int orderId, int userId) throws Exception {
        Map<String, Object> o = Db.one("SELECT * FROM orders WHERE id = ? AND user_id = ?", orderId, userId);
        if (o == null) throw new ApiException(404, "Order not found");
        int step = Util.i(o.get("status_step"));
        if (step == 0) throw new ApiException(400, "This order was cancelled");
        if (step >= 5) throw new ApiException(400, "This order is already delivered");

        int next = step + 1;
        String city = (String) o.get("ship_city");
        // The message and location we show for each new stage
        String[] notes = {
                "", "Your items are packed and ready to leave.", "Your parcel has left our warehouse with Hub Express.",
                "Our delivery partner is on the way to you.", "Delivered. Thank you for shopping with Fashion Store Hub!"};
        String[] places = {
                "", "Fashion Hub Warehouse, Bengaluru", "Regional Sorting Centre", city + " Delivery Station", city};

        try (Connection c = Db.open()) {
            Db.update(c, "UPDATE orders SET status_step = ? WHERE id = ?", next, orderId);
            if (next == 5) Db.update(c, "UPDATE orders SET payment_status = 'Paid' WHERE id = ?", orderId);   // COD is paid on delivery
            addEvent(c, orderId, next, notes[next - 1], places[next - 1]);
        }
        return detail(orderId, userId);
    }

    private Object cancel(int orderId, int userId) throws Exception {
        Map<String, Object> o = Db.one("SELECT * FROM orders WHERE id = ? AND user_id = ?", orderId, userId);
        if (o == null) throw new ApiException(404, "Order not found");
        int step = Util.i(o.get("status_step"));
        if (step == 0 || step > 2) throw new ApiException(400, "This order can no longer be cancelled");

        try (Connection c = Db.open()) {
            c.setAutoCommit(false);
            // Put the items back in stock and give the coins back
            for (Map<String, Object> it : Db.query(c, "SELECT product_id, qty FROM order_items WHERE order_id = ?", orderId))
                Db.update(c, "UPDATE products SET stock = stock + ? WHERE id = ?", it.get("qty"), it.get("product_id"));
            Db.update(c, "UPDATE users SET coins = GREATEST(coins + ? - ?, 0) WHERE id = ?", o.get("coins_used"), o.get("coins_earned"), userId);
            Db.update(c, "UPDATE orders SET status_step = 0, payment_status = ? WHERE id = ?",
                    o.get("payment_method").equals("COD") ? "Cancelled" : "Refund initiated", orderId);
            Db.insert(c, "INSERT INTO order_tracking (order_id, step, title, note, location) VALUES (?,?,?,?,?)",
                    orderId, 0, "Cancelled", o.get("payment_method").equals("COD") ? "Order cancelled by you." : "Order cancelled. Refund will reach you in 3-5 days.", o.get("ship_city"));
            c.commit();
        }
        return detail(orderId, userId);
    }

    private static void addEvent(Connection c, long orderId, int step, String note, String location) throws Exception {
        Db.insert(c, "INSERT INTO order_tracking (order_id, step, title, note, location) VALUES (?,?,?,?,?)",
                orderId, step, STEPS[step - 1], note, location);
    }
}
