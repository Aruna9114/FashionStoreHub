package com.fashionhub;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.util.Map;

/**
 * One request from the browser. Example: GET /api/products/12?size=M
 *   method = "GET"
 *   parts  = ["products", "12"]     (the URL split by "/", without "api")
 *   query  = {size=M}               (the part after the ?)
 *   body   = the JSON the browser sent (for POST / PUT)
 */
public class Req {
    public final String method;
    public final String[] parts;
    public final Map<String, String> query;
    public final JsonObject body;
    private final String token;

    public Req(String method, String[] parts, Map<String, String> query, JsonObject body, String token) {
        this.method = method;
        this.parts = parts;
        this.query = query;
        this.body = body;
        this.token = token;
    }

    /** Read a text value from the JSON body. Returns null if it is missing. */
    public String str(String key) {
        JsonElement e = body.get(key);
        return (e == null || e.isJsonNull()) ? null : e.getAsString().trim();
    }

    /** Read a whole number from the JSON body, or use a default if it is missing. */
    public int num(String key, int fallback) {
        JsonElement e = body.get(key);
        return (e == null || e.isJsonNull()) ? fallback : e.getAsInt();
    }

    /** Read a query value like ?q=shirt. Returns the fallback if it is missing. */
    public String q(String key, String fallback) {
        String v = query.get(key);
        return (v == null || v.isEmpty()) ? fallback : v;
    }

    /** The id of the logged-in user, or null if nobody is logged in. */
    public Integer userIdOrNull() throws Exception {
        if (token == null) return null;
        Map<String, Object> row = Db.one("SELECT user_id FROM sessions WHERE token = ?", token);
        return row == null ? null : ((Number) row.get("user_id")).intValue();
    }

    /** Same as above, but stops with a 401 error when the user is not logged in. */
    public int userId() throws Exception {
        Integer id = userIdOrNull();
        if (id == null) throw new ApiException(401, "Please login to continue");
        return id;
    }

    public String token() {
        return token;
    }

    /** Is this URL piece a number? (used to tell /products/12 from /products/search) */
    public static boolean isNumber(String s) {
        return s != null && s.matches("\\d+");
    }
}
