
import express from "express";
import { validationResult } from "express-validator";

import * as ProductController from "./product.controller.js";

import {
    productValidation,
    productIdValidation
} from "./product.validation.js";

import { protectAdmin } from "../../middleware/auth.middleware.js";
import upload from "../../middleware/upload.middleware.js";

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

// PUBLIC ROUTES
router.get("/", ProductController.getProducts);

router.get(
    "/:id",
    productIdValidation,
    validateRequest,
    ProductController.getProduct
);

// ADMIN ROUTES
router.post(
    "/",
    protectAdmin,
    upload.single("image"),
    productValidation,
    validateRequest,
    ProductController.createProduct
);

router.put(
    "/:id",
    protectAdmin,
    upload.single("image"),
    [...productIdValidation, ...productValidation],
    validateRequest,
    ProductController.updateProduct
);

router.delete(
    "/:id",
    protectAdmin,
    productIdValidation,
    validateRequest,
    ProductController.deleteProduct
);

export default router;
