
import { body, param } from "express-validator";

export const productValidation = [
    body("product_name")
        .trim()
        .notEmpty()
        .withMessage("Product name is required")
        .isLength({ max: 255 })
        .withMessage("Product name cannot exceed 255 characters"),
body("pack_size_grams")
    .notEmpty()
    .withMessage("Packet size is required")
    .isInt({ min: 1 })
    .withMessage("Packet size must be a positive integer"),
    body("quantity")
        .notEmpty()
        .withMessage("Quantity is required")
        .isInt({ min: 0 })
        .withMessage("Quantity must be a non-negative integer"),

    body("price")
        .notEmpty()
        .withMessage("Price is required")
        .isFloat({ min: 0 })
        .withMessage("Price must be a non-negative number"),

    body("currency")
    .equals("USD")
    .withMessage("Only USD currency is allowed"),

    body("availability")
        .isIn(["available", "unavailable"])
        .withMessage("Invalid availability status")
];

export const productIdValidation = [
    param("id")
        .isInt({ min: 1 })
        .withMessage("Invalid product ID")
];
