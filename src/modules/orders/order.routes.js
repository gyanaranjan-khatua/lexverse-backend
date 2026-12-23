
import express from "express";
import { validationResult } from "express-validator";

import * as OrderController from "./order.controller.js";

import {
    createOrderValidation,
    orderIdValidation,
    updateOrderStatusValidation
} from "./order.validation.js";

import { protectAdmin } from "../../middleware/auth.middleware.js";

const router = express.Router();

const validateRequest = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            errors: errors.array()
        });
    }

    next();
};

// PUBLIC CUSTOMER ROUTE
router.post(
    "/",
    createOrderValidation,
    validateRequest,
    OrderController.createOrder
);

// ADMIN ROUTES
router.get(
    "/",
    protectAdmin,
    OrderController.getOrders
);

router.get(
    "/:id",
    protectAdmin,
    orderIdValidation,
    validateRequest,
    OrderController.getOrder
);

router.patch(
    "/:id/status",
    protectAdmin,
    [
        ...orderIdValidation,
        ...updateOrderStatusValidation
    ],
    validateRequest,
    OrderController.updateOrderStatus
);

export default router;
