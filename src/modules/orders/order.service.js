
import crypto from "crypto";
import pool from "../../config/db.js";
import * as OrderModel from "./order.model.js";

export const createOrder = async (data) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const {
            customer_name,
            customer_email,
            customer_phone,
            customer_address,
            items
        } = data;

        // Combine duplicate product IDs
        const quantities = new Map();

        for (const item of items) {
            const id = Number(item.product_id);
            const quantity = Number(item.quantity);

            quantities.set(
                id,
                (quantities.get(id) || 0) + quantity
            );
        }

        const normalizedItems = [...quantities.entries()];

        const productIds = normalizedItems
            .map(([id]) => id)
            .sort((a, b) => a - b);

        const placeholders = productIds.map(() => "?").join(",");

        // Fetch and lock products during checkout
        const [products] = await connection.execute(
            `SELECT * FROM products
             WHERE id IN (${placeholders})
             ORDER BY id
             FOR UPDATE`,
            productIds
        );

        if (products.length !== productIds.length) {
            throw new Error("One or more products were not found");
        }

        const productMap = new Map(
            products.map(product => [product.id, product])
        );

        let subtotal = 0;
        let currency = null;

        const orderItems = [];

        for (const [productId, quantity] of normalizedItems) {
            const product = productMap.get(productId);

            if (product.availability !== "available") {
                throw new Error(
                    `${product.product_name} is currently unavailable`
                );
            }

            if (product.quantity < quantity) {
                throw new Error(
                    `Insufficient stock for ${product.product_name}`
                );
            }

            if (currency && currency !== product.currency) {
                throw new Error(
                    "Products with different currencies cannot be ordered together"
                );
            }

            currency = product.currency;

            const unitPrice = Number(product.price);
            const totalPrice = Number(
                (unitPrice * quantity).toFixed(2)
            );

            subtotal = Number(
                (subtotal + totalPrice).toFixed(2)
            );

            orderItems.push({
                product_id: product.id,
                product_name: product.product_name,
                product_image: product.image,
                quantity,
                unit_price: unitPrice,
                currency: product.currency,
                total_price: totalPrice
            });
        }

        // Generate unique order number
        const orderNumber = `LEX-${Date.now()}-${crypto
            .randomBytes(3)
            .toString("hex")
            .toUpperCase()}`;

        // Create order
        const [orderResult] = await connection.execute(
            `INSERT INTO orders (
                order_number,
                customer_name,
                customer_email,
                customer_phone,
                customer_address,
                currency,
                subtotal,
                total_amount
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                orderNumber,
                customer_name,
                customer_email,
                customer_phone,
                customer_address || null,
                currency,
                subtotal,
                subtotal
            ]
        );

        const orderId = orderResult.insertId;

        // Save order items and deduct stock
        for (const item of orderItems) {
            await connection.execute(
                `INSERT INTO order_items (
                    order_id,
                    product_id,
                    product_name,
                    product_image,
                    quantity,
                    unit_price,
                    currency,
                    total_price
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    orderId,
                    item.product_id,
                    item.product_name,
                    item.product_image,
                    item.quantity,
                    item.unit_price,
                    item.currency,
                    item.total_price
                ]
            );

            await connection.execute(
                `UPDATE products
                 SET quantity = quantity - ?
                 WHERE id = ?`,
                [item.quantity, item.product_id]
            );
        }

        await connection.commit();

        return await OrderModel.getOrderById(orderId);

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};

// Get all orders
export const getOrders = async () => {
    return await OrderModel.getAllOrders();
};

// Get single order
export const getOrder = async (id) => {
    const order = await OrderModel.getOrderById(id);

    if (!order) {
        throw new Error("Order not found");
    }

    return order;
};

export const updateOrderStatus = async (id, status) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [orders] = await connection.execute(
            "SELECT * FROM orders WHERE id = ? FOR UPDATE",
            [id]
        );

        if (!orders.length) {
            throw new Error("Order not found");
        }

        const order = orders[0];

        if (order.order_status === "cancelled") {
            throw new Error("Cancelled orders cannot be reopened");
        }

        if (
            order.order_status === "delivered" &&
            status !== "delivered"
        ) {
            throw new Error("Delivered orders cannot be changed");
        }

        // Restore stock when order is cancelled
        if (status === "cancelled") {
            const [items] = await connection.execute(
                "SELECT product_id, quantity FROM order_items WHERE order_id = ?",
                [id]
            );

            for (const item of items) {
                await connection.execute(
                    `UPDATE products
                     SET quantity = quantity + ?
                     WHERE id = ?`,
                    [item.quantity, item.product_id]
                );
            }
        }

        await connection.execute(
            "UPDATE orders SET order_status = ? WHERE id = ?",
            [status, id]
        );

        await connection.commit();

        return await OrderModel.getOrderById(id);

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};
