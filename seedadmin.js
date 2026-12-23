
import dotenv from "dotenv";
dotenv.config();

import bcrypt from "bcryptjs";
import pool from "./src/config/db.js";

const seedAdmin = async () => {
    try {
        const name = process.env.ADMIN_NAME;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        // Validate environment variables
        if (!name || !email || !password) {
            throw new Error("Admin environment variables are missing");
        }

        // Check existing admin
        const [existingAdmin] = await pool.execute(
            "SELECT id FROM admins WHERE email = ?",
            [email]
        );

        if (existingAdmin.length > 0) {
            console.log("Admin already exists!");
            return;
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Insert admin
        await pool.execute(
            `INSERT INTO admins (name, email, password)
             VALUES (?, ?, ?)`,
            [name, email, hashedPassword]
        );

        console.log("Admin created successfully!");
        console.log("Admin Email:", email);

    } catch (error) {
        console.error("Admin seeding failed:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
};

seedAdmin();
