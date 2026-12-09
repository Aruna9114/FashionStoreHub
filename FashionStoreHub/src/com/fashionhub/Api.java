package com.fashionhub;

/**
 * Every part of our backend (login, products, cart, orders...) is one class that implements this interface.
 * It receives the request and returns any Java object, which is sent back to the browser as JSON.
 */
public interface Api {
    Object handle(Req req) throws Exception;
}
