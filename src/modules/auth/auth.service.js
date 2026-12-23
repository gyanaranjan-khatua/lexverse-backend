
import pool from "../../config/db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
export const loginAdmin = async (email, password) => {
    // Find admin by email
    const [admins] = await pool.execute(
        "SELECT id, name, email, password FROM admins WHERE email = ?",
        [email]
    );

    if (admins.length === 0) {
        throw new Error("Invalid email or password");
    }

    const admin = admins[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(
        password,
        admin.password
    );

    if (!isPasswordValid) {
        throw new Error("Invalid email or password");
    }

    // Generate JWT token
    const token = jwt.sign(
        {
            id: admin.id,
            email: admin.email,
            role: "admin"
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1d"
        }
    );

    return {
        token,
        admin: {
            id: admin.id,
            name: admin.name,
            email: admin.email,
            role: "admin"
        }
    };
};
export const logoutAdmin = async (token, decoded) => {
    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    const expiresAt = new Date(decoded.exp * 1000);

    await pool.execute(
        `INSERT INTO token_blacklist (token_hash, expires_at)
         VALUES (?, ?)`,
        [tokenHash, expiresAt]
    );

    return true;
};