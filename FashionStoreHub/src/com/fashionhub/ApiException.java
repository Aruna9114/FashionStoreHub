package com.fashionhub;

/** An error we want to show the user, for example "Wrong password". It carries an HTTP status code. */
public class ApiException extends Exception {
    public final int status;

    public ApiException(int status, String message) {
        super(message);
        this.status = status;
    }
}
