package com.fashionhub;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Map;

/** Small helper methods used in many places. */
public class Util {
    private static final SecureRandom RANDOM = new SecureRandom();

    /** Random text such as a salt or a session token. */
    public static String randomHex(int bytes) {
        byte[] b = new byte[bytes];
        RANDOM.nextBytes(b);
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    /** SHA-256 of (salt + password). We store only this hash, never the password. */
    public static String hash(String salt, String password) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] out = md.digest((salt + password).getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte x : out) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    /** A database number (Integer or Double) as a double. */
    public static double d(Object o) {
        return ((Number) o).doubleValue();
    }

    public static int i(Object o) {
        return ((Number) o).intValue();
    }

    /** Round money to 2 decimals. */
    public static double round(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    /** Make a new login session and return its token. */
    public static String newSession(int userId) throws Exception {
        String token = randomHex(20);
        Db.update("INSERT INTO sessions (token, user_id) VALUES (?, ?)", token, userId);
        return token;
    }

    public static Map<String, Object> publicUser(int userId) throws Exception {
        return Db.one("SELECT id, name, email, phone, coins FROM users WHERE id = ?", userId);
    }
}
