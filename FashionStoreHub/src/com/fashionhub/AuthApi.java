package com.fashionhub;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Register, login, logout and "who am I".
 *   POST /api/auth/register   POST /api/auth/login   GET /api/auth/me   POST /api/auth/logout
 */
public class AuthApi implements Api {

    public Object handle(Req r) throws Exception {
        String action = r.parts.length > 1 ? r.parts[1] : "";
        switch (action) {
            case "register": return register(r);
            case "login":    return login(r);
            case "me":       return Map.of("user", Util.publicUser(r.userId()));
            case "logout":
                if (r.token() != null) Db.update("DELETE FROM sessions WHERE token = ?", r.token());
                return Map.of("ok", true);
            default: throw new ApiException(404, "Unknown action");
        }
    }

    private Object register(Req r) throws Exception {
        String name = r.str("name"), email = r.str("email"), phone = r.str("phone"), password = r.str("password");

        // 1. Check the input (the browser also checks, but we never trust the browser)
        if (name == null || name.length() < 2) throw new ApiException(400, "Please enter your name");
        if (email == null || !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) throw new ApiException(400, "Please enter a valid email");
        if (phone == null || !phone.matches("[6-9]\\d{9}")) throw new ApiException(400, "Enter a 10-digit mobile number");
        if (password == null || password.length() < 6) throw new ApiException(400, "Password must be at least 6 characters");
        email = email.toLowerCase();

        // 2. Is this email already used?
        if (Db.one("SELECT id FROM users WHERE email = ?", email) != null)
            throw new ApiException(409, "This email is already registered. Please login.");

        // 3. Save the user. New users get 100 Hub Coins as a welcome gift.
        String salt = Util.randomHex(8);
        long id = Db.insert("INSERT INTO users (name, email, phone, salt, password_hash, coins) VALUES (?,?,?,?,?,100)",
                name, email, phone, salt, Util.hash(salt, password));

        return loginResult((int) id);
    }

    private Object login(Req r) throws Exception {
        String email = r.str("email"), password = r.str("password");
        if (email == null || password == null) throw new ApiException(400, "Enter email and password");

        Map<String, Object> u = Db.one("SELECT id, salt, password_hash FROM users WHERE email = ?", email.toLowerCase());
        // Same message for "no such user" and "wrong password" so nobody can guess which emails exist
        if (u == null || !u.get("password_hash").equals(Util.hash((String) u.get("salt"), password)))
            throw new ApiException(401, "Wrong email or password");

        return loginResult(Util.i(u.get("id")));
    }

    private Map<String, Object> loginResult(int userId) throws Exception {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("token", Util.newSession(userId));
        out.put("user", Util.publicUser(userId));
        return out;
    }
}
