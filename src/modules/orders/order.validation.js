
import { body, param } from "express-validator";

export const createOrderValidation = [
    body("customer_name")
        .trim()
        .notEmpty()
        .withMessage("Customer name is required"),

    body("customer_email")
        .trim()
        .isEmail()
        .withMessage("Enter a valid email"),

    body("customer_phone")
        .trim()
        .notEmpty()
        .withMessage("Phone number is required")
        .isLength({ max: 20 }),

    body("customer_address")
        .optional({ values: "null" })
        .isString(),

    body("items")
        .isArray({ min: 1 })
        .withMessage("At least one product is required"),

    body("items.*.product_id")
        .isInt({ min: 1 })
        .withMessage("Invalid product ID"),

    body("items.*.quantity")
        .isInt({ min: 1 })
        .withMessage("Quantity must be at least 1")
];

export const orderIdValidation = [
    param("id")
        .isInt({ min: 1 })
        .withMessage("Invalid order ID")
];

export const updateOrderStatusValidation = [
    body("order_status")
        .isIn([
            "pending",
            "confirmed",
            "processing",
            "shipped",
            "delivered",
            "cancelled"
        ])
        .withMessage("Invalid order status")
];
