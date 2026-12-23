
import jwt from "jsonwebtoken";
import crypto from "crypto";
import pool from "../config/db.js";

export const protectAdmin = async (req, res, next) => {
    try {
        // 1. Get authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Authentication token required."
            });
        }

        // 2. Extract token
        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token."
            });
        }

        // 3. Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // 4. Check admin role
        if (decoded.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Admin access required."
            });
        }

        // 5. Generate token hash
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // 6. Check whether token is blacklisted
        const [blacklisted] = await pool.execute(
            "SELECT id FROM token_blacklist WHERE token_hash = ? LIMIT 1",
            [tokenHash]
        );

        if (blacklisted.length > 0) {
            return res.status(401).json({
                success: false,
                message: "Session expired. Please login again."
            });
        }

        // 7. Attach admin information to request
        req.admin = decoded;

        // 8. Allow request to continue
        next();

    } catch (error) {
        console.error("AUTH MIDDLEWARE ERROR:", error.message);

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError" ||
            error.name === "NotBeforeError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired authentication token."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Authentication service error."
        });
    }
};
