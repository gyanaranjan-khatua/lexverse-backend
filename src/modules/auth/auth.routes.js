
import express from "express";
import { validationResult } from "express-validator";
import { protectAdmin } from "../../middleware/auth.middleware.js";
import { login } from "./auth.controller.js";
import { loginValidation } from "./auth.validation.js";
import { logout } from "./auth.controller.js";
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

router.post(
    "/login",
    loginValidation,
    validateRequest,
    login
);

router.get("/profile", protectAdmin, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Protected admin route accessed successfully",
        admin: req.admin
    });
});
router.post("/logout", protectAdmin, logout);
export default router;
