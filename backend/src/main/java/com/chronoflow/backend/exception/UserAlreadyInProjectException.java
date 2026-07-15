package com.chronoflow.backend.exception;

public class UserAlreadyInProjectException extends RuntimeException {

    public UserAlreadyInProjectException(String message) {
        super(message);
    }
}
