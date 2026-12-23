
import pool from "../../config/db.js";

export const getDashboardStats = async () => {

    // 1. Product statistics
    const [productStats] = await pool.execute(`
        SELECT
            COUNT(*) AS total_products,

            SUM(
                CASE
                    WHEN availability = 'available'
                    THEN 1 ELSE 0
                END
            ) AS available_products,

            SUM(
                CASE
                    WHEN availability = 'unavailable'
                    THEN 1 ELSE 0
                END
            ) AS unavailable_products,

            SUM(quantity) AS total_stock

        FROM products
    `);

    // 2. Order statistics
    const [orderStats] = await pool.execute(`
        SELECT
            COUNT(*) AS total_orders,

            SUM(order_status = 'pending') AS pending_orders,

            SUM(order_status = 'confirmed') AS confirmed_orders,

            SUM(order_status = 'processing') AS processing_orders,

            SUM(order_status = 'shipped') AS shipped_orders,

            SUM(order_status = 'delivered') AS delivered_orders,

            SUM(order_status = 'cancelled') AS cancelled_orders

        FROM orders
    `);

    // 3. Revenue grouped by currency
    // Cancelled orders are excluded.
    const [revenueStats] = await pool.execute(`
        SELECT
            currency,
            SUM(total_amount) AS total_revenue,
            COUNT(*) AS order_count

        FROM orders

        WHERE order_status != 'cancelled'

        GROUP BY currency
    `);

    // 4. Recent orders
    const [recentOrders] = await pool.execute(`
        SELECT
            id,
            order_number,
            customer_name,
            customer_email,
            currency,
            total_amount,
            order_status,
            created_at

        FROM orders

        ORDER BY created_at DESC

        LIMIT 5
    `);

    // 5. Recent products
    const [recentProducts] = await pool.execute(`
        SELECT
            id,
            product_name,
            image,
            quantity,
            price,
            currency,
            availability,
            created_at

        FROM products

        ORDER BY created_at DESC

        LIMIT 5
    `);

    // Convert aggregate values into numbers
    const products = productStats[0];
    const orders = orderStats[0];

     return {
        products: {
            total_products: Number(products.total_products || 0),
            available_products: Number(products.available_products || 0),
            unavailable_products: Number(products.unavailable_products || 0),
            total_stock: Number(products.total_stock || 0)
        },

        orders: {
            total_orders: Number(orders.total_orders || 0),
            pending_orders: Number(orders.pending_orders || 0),
            confirmed_orders: Number(orders.confirmed_orders || 0),
            processing_orders: Number(orders.processing_orders || 0),
            shipped_orders: Number(orders.shipped_orders || 0),
            delivered_orders: Number(orders.delivered_orders || 0),
            cancelled_orders: Number(orders.cancelled_orders || 0)
        },

        revenue: revenueStats.map(item => ({
            currency: item.currency,
            total_revenue: Number(item.total_revenue || 0),
            order_count: Number(item.order_count || 0)
        })),

        recent_orders: recentOrders,
        recent_products: recentProducts
    };

};
