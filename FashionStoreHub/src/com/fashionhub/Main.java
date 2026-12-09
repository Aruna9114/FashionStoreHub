package com.fashionhub;

import com.google.gson.*;
import com.sun.net.httpserver.*;
import java.io.*;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.sql.*;
import java.util.*;
import java.util.concurrent.Executors;

/**
 * START HERE. This class starts a small web server (built into Java) that does two jobs:
 *   1. /api/...   -> runs our Java code (login, products, cart, orders) and answers with JSON
 *   2. everything else -> sends the HTML / CSS / JavaScript files from the "web" folder
 *
 * Run:  java -cp "out:lib/*" com.fashionhub.Main            (start the website)
 *       java -cp "out:lib/*" com.fashionhub.Main --setup    (create database + sample data)
 */
public class Main {
    static final Gson GSON = new Gson();

    public static void main(String[] args) throws Exception {
        Properties config = new Properties();
        try (InputStream in = new FileInputStream("db.properties")) {
            config.load(in);
        } catch (IOException e) {
            System.out.println("Cannot find db.properties. Run this program from the FashionStoreHub folder.");
            return;
        }
        Db.init(config);

        if (args.length > 0 && args[0].equals("--setup")) {
            setupDatabase();
            return;
        }

        // Check that MySQL is reachable before starting
        try (Connection c = Db.open()) {
            System.out.println("Connected to MySQL database: " + Db.name);
        } catch (SQLException e) {
            System.out.println("\nCould not connect to MySQL: " + e.getMessage());
            System.out.println("1) Is MySQL running?  2) Are db.user / db.password in db.properties correct?");
            System.out.println("3) Did you create the database?  Run:  java -cp \"out:lib/*\" com.fashionhub.Main --setup\n");
            return;
        }

        // The router: first word after /api/ decides which class answers
        Map<String, Api> routes = new HashMap<>();
        routes.put("auth", new AuthApi());
        routes.put("products", new ProductApi());
        Api store = new StoreApi();
        for (String name : new String[]{"home", "categories", "coupons", "delivery"}) routes.put(name, store);
        routes.put("cart", new CartApi());
        routes.put("wishlist", new WishlistApi());
        routes.put("orders", new OrderApi());

        int port = Integer.parseInt(config.getProperty("server.port", "8080"));
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api", exchange -> handleApi(exchange, routes));
        server.createContext("/", Main::handleFile);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        System.out.println("Fashion Store Hub is running  ->  http://localhost:" + port);
    }

    // ------------------------------------------------------------------ API requests
    static void handleApi(HttpExchange ex, Map<String, Api> routes) throws IOException {
        int status = 200;
        Object result;
        try {
            // Split /api/products/12?x=1 into parts = [products, 12]
            String path = ex.getRequestURI().getPath().substring("/api".length());
            String[] parts = Arrays.stream(path.split("/")).filter(s -> !s.isEmpty()).toArray(String[]::new);
            Api api = parts.length == 0 ? null : routes.get(parts[0]);
            if (api == null) throw new ApiException(404, "Unknown API");

            // Read the JSON body (for POST / PUT)
            String bodyText = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            JsonObject body = bodyText.isBlank() ? new JsonObject() : JsonParser.parseString(bodyText).getAsJsonObject();

            // The login token comes in the header  "Authorization: Bearer <token>"
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            String token = (auth != null && auth.startsWith("Bearer ")) ? auth.substring(7) : null;

            Req req = new Req(ex.getRequestMethod(), parts, parseQuery(ex.getRequestURI().getRawQuery()), body, token);
            result = api.handle(req);
        } catch (ApiException e) {
            status = e.status;
            result = Map.of("error", e.getMessage());
        } catch (NumberFormatException | JsonSyntaxException | IllegalStateException e) {
            status = 400;
            result = Map.of("error", "Invalid request");
        } catch (Exception e) {
            e.printStackTrace();
            status = 500;
            result = Map.of("error", "Something went wrong on the server");
        }
        byte[] bytes = GSON.toJson(result).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    static Map<String, String> parseQuery(String raw) {
        Map<String, String> map = new HashMap<>();
        if (raw == null) return map;
        for (String pair : raw.split("&")) {
            String[] kv = pair.split("=", 2);
            map.put(URLDecoder.decode(kv[0], StandardCharsets.UTF_8), kv.length > 1 ? URLDecoder.decode(kv[1], StandardCharsets.UTF_8) : "");
        }
        return map;
    }

    // ------------------------------------------------------------------ HTML / CSS / JS files
    static void handleFile(HttpExchange ex) throws IOException {
        Path root = Paths.get("web").toAbsolutePath().normalize();
        String path = ex.getRequestURI().getPath();
        if (path.equals("/")) path = "/index.html";
        Path file = root.resolve(path.substring(1)).normalize();

        // Safety: never serve a file outside the web folder
        if (!file.startsWith(root) || !Files.isRegularFile(file)) {
            byte[] msg = "404 - Page not found".getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(404, msg.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(msg); }
            return;
        }
        String name = file.getFileName().toString();
        String type = name.endsWith(".html") ? "text/html; charset=utf-8"
                : name.endsWith(".css") ? "text/css; charset=utf-8"
                : name.endsWith(".js") ? "application/javascript; charset=utf-8"
                : name.endsWith(".svg") ? "image/svg+xml"
                : name.endsWith(".png") ? "image/png"
                : name.endsWith(".jpg") || name.endsWith(".jpeg") ? "image/jpeg"
                : name.endsWith(".webp") ? "image/webp" : "application/octet-stream";
        byte[] bytes = Files.readAllBytes(file);
        ex.getResponseHeaders().set("Content-Type", type);
        ex.getResponseHeaders().set("Cache-Control", "no-cache");
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    // ------------------------------------------------------------------ --setup : run database/schema.sql
    static void setupDatabase() throws Exception {
        String sqlText = Files.readString(Paths.get("database", "schema.sql"), StandardCharsets.UTF_8);
        StringBuilder current = new StringBuilder();
        int count = 0;
        try (Connection c = Db.openServer(); Statement st = c.createStatement()) {
            for (String line : sqlText.split("\n")) {
                if (line.trim().startsWith("--")) continue;          // skip comment lines
                current.append(line).append("\n");
                if (line.trim().endsWith(";")) {                      // a statement is complete
                    st.execute(current.toString());
                    current.setLength(0);
                    count++;
                }
            }
        }
        System.out.println("Database ready! " + count + " SQL statements ran. Now start the website without --setup.");
    }
}
