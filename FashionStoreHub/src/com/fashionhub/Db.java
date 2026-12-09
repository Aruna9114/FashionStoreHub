package com.fashionhub;

import java.math.BigDecimal;
import java.sql.*;
import java.util.*;

/**
 * All database work goes through this small helper class (JDBC).
 * We always use "?" placeholders (PreparedStatement) so a user can never inject SQL.
 */
public class Db {
    static String host, port, name, user, password;

    static void init(Properties p) {
        host = p.getProperty("db.host", "localhost");
        port = p.getProperty("db.port", "3306");
        name = p.getProperty("db.name", "fashion_store_hub");
        user = p.getProperty("db.user", "root");
        password = p.getProperty("db.password", "");
    }

    /** Connection to the fashion_store_hub database. */
    public static Connection open() throws SQLException {
        return DriverManager.getConnection(url(name), user, password);
    }

    /** Connection to the MySQL server without choosing a database (used by --setup). */
    public static Connection openServer() throws SQLException {
        return DriverManager.getConnection(url(""), user, password);
    }

    private static String url(String db) {
        return "jdbc:mysql://" + host + ":" + port + "/" + db
                + "?useSSL=false&allowPublicKeyRetrieval=true&characterEncoding=UTF-8";
    }

    // ---------- SELECT: returns a list of rows, each row is a Map (column name -> value) ----------

    public static List<Map<String, Object>> query(String sql, Object... args) throws SQLException {
        try (Connection c = open()) {
            return query(c, sql, args);
        }
    }

    public static List<Map<String, Object>> query(Connection c, String sql, Object... args) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(sql)) {
            bind(ps, args);
            try (ResultSet rs = ps.executeQuery()) {
                ResultSetMetaData md = rs.getMetaData();
                List<Map<String, Object>> rows = new ArrayList<>();
                while (rs.next()) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    for (int i = 1; i <= md.getColumnCount(); i++) {
                        row.put(md.getColumnLabel(i), clean(rs.getObject(i)));
                    }
                    rows.add(row);
                }
                return rows;
            }
        }
    }

    /** First row of a SELECT, or null when there is no row. */
    public static Map<String, Object> one(String sql, Object... args) throws SQLException {
        List<Map<String, Object>> rows = query(sql, args);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public static Map<String, Object> one(Connection c, String sql, Object... args) throws SQLException {
        List<Map<String, Object>> rows = query(c, sql, args);
        return rows.isEmpty() ? null : rows.get(0);
    }

    // ---------- INSERT / UPDATE / DELETE ----------

    /** Runs INSERT/UPDATE/DELETE and returns the number of changed rows. */
    public static int update(String sql, Object... args) throws SQLException {
        try (Connection c = open()) {
            return update(c, sql, args);
        }
    }

    public static int update(Connection c, String sql, Object... args) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(sql)) {
            bind(ps, args);
            return ps.executeUpdate();
        }
    }

    /** Runs an INSERT and returns the new auto-generated id. */
    public static long insert(Connection c, String sql, Object... args) throws SQLException {
        try (PreparedStatement ps = c.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            bind(ps, args);
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                return keys.next() ? keys.getLong(1) : 0;
            }
        }
    }

    public static long insert(String sql, Object... args) throws SQLException {
        try (Connection c = open()) {
            return insert(c, sql, args);
        }
    }

    // ---------- helpers ----------

    private static void bind(PreparedStatement ps, Object[] args) throws SQLException {
        for (int i = 0; i < args.length; i++) ps.setObject(i + 1, args[i]);
    }

    /** Convert database types into simple types that are easy to turn into JSON. */
    private static Object clean(Object v) {
        if (v instanceof BigDecimal) return ((BigDecimal) v).doubleValue();
        if (v instanceof Boolean) return ((Boolean) v) ? 1 : 0;
        if (v instanceof Timestamp || v instanceof java.sql.Date || v instanceof java.util.Date) return v.toString();
        if (v instanceof Long) {                 // small numbers are easier as Integer
            long l = (Long) v;
            if (l >= Integer.MIN_VALUE && l <= Integer.MAX_VALUE) return (int) l;
        }
        return v;
    }
}
