
import pool from "../../config/db.js";

// Get all orders
export const getAllOrders = async () => {
    const [rows] = await pool.execute(`
        SELECT
            id,
            order_number,
            customer_name,
            customer_email,
            customer_phone,
            currency,
            subtotal,
            total_amount,
            order_status,
            created_at
        FROM orders
        ORDER BY created_at DESC
    `);

    return rows;
};

// Get order by ID
export const getOrderById = async (id) => {
    const [orders] = await pool.execute(
        "SELECT * FROM orders WHERE id = ?",
        [id]
    );

    if (!orders.length) return null;

    const [items] = await pool.execute(
        `SELECT * FROM order_items WHERE order_id = ?`,
        [id]
    );

    return {
        ...orders[0],
        items
    };
};
