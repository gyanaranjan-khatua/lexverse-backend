
import pool from "../../config/db.js";

export const expirePendingPayments = async () => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock expired pending orders so another worker cannot
    // restore the same stock simultaneously.
    const [expiredOrders] = await connection.query(
      `SELECT id, order_number
       FROM orders
       WHERE payment_status = 'pending'
         AND order_status = 'pending'
         AND payment_expires_at IS NOT NULL
         AND payment_expires_at <= NOW()
       ORDER BY id ASC
       LIMIT 50
       FOR UPDATE`
    );

    let expiredCount = 0;

    for (const order of expiredOrders) {
      const [items] = await connection.query(
        `SELECT product_id, quantity
         FROM order_items
         WHERE order_id = ?`,
        [order.id]
      );

      // Restore the stock reserved by this order.
      for (const item of items) {
        await connection.query(
          `UPDATE products
           SET quantity = quantity + ?
           WHERE id = ?`,
          [item.quantity, item.product_id]
        );
      }

      // Mark as expired only after restoring stock.
      await connection.query(
        `UPDATE orders
         SET payment_status = 'failed',
             order_status = 'cancelled'
         WHERE id = ?
           AND payment_status = 'pending'
           AND order_status = 'pending'`,
        [order.id]
      );

      expiredCount++;
      console.log(`Expired payment order: ${order.order_number}`);
    }

    await connection.commit();

    return expiredCount;
  } catch (error) {
    await connection.rollback();
    console.error("Payment Expiry Worker Error:", error);
    throw error;
  } finally {
    connection.release();
  }
};
