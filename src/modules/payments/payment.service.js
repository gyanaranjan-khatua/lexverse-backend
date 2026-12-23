
import Razorpay from "razorpay";
import crypto from "crypto";
import pool from "../../config/db.js";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const toSmallestUnit = (amount) => {
  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Invalid payment amount.");
  }

  return Math.round(value * 100);
};

export const createPaymentOrder = async (data) => {
  const connection = await pool.getConnection();

  let dbOrderId;

  try {
    await connection.beginTransaction();

    const {
      customer_name,
      customer_email,
      customer_phone,
      customer_address,
      items,
    } = data;

    if (
      !customer_name ||
      !customer_email ||
      !customer_phone ||
      !customer_address ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      throw new Error("Please provide all customer details and cart items.");
    }

    // Combine duplicate product IDs.
    const combinedItems = new Map();

    for (const item of items) {
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);

      if (
        !Number.isInteger(productId) ||
        productId <= 0 ||
        !Number.isInteger(quantity) ||
        quantity <= 0
      ) {
        throw new Error("Invalid product or quantity.");
      }

      combinedItems.set(
        productId,
        (combinedItems.get(productId) || 0) + quantity
      );
    }

    const productIds = [...combinedItems.keys()];
    const placeholders = productIds.map(() => "?").join(",");

    const [products] = await connection.query(
      `SELECT * FROM products
       WHERE id IN (${placeholders})
       ORDER BY id
       FOR UPDATE`,
      productIds
    );

    if (products.length !== productIds.length) {
      throw new Error("One or more products were not found.");
    }

  const currency = "USD";
    let subtotal = 0;

    const orderItems = [];

    for (const product of products) {
      const quantity = combinedItems.get(product.id);

      if (product.availability !== "available") {
        throw new Error(`${product.product_name} is unavailable.`);
      }

      if (Number(product.quantity) < quantity) {
        throw new Error(`Insufficient stock for ${product.product_name}.`);
      }

  if (String(product.currency).toUpperCase() !== "USD") {
  throw new Error(
    `${product.product_name} does not have USD currency.`
  );
}

      const unitPrice = Number(product.price);
      const totalPrice = Number((unitPrice * quantity).toFixed(2));

      subtotal = Number((subtotal + totalPrice).toFixed(2));

      orderItems.push({
        product,
        quantity,
        unitPrice,
        totalPrice,
      });
    }

  
    // Generate a unique order number.
    const orderNumber = `LEX-${Date.now()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    // Create the pending database order.
    const [orderResult] = await connection.query(
      `INSERT INTO orders
 (order_number, customer_name, customer_email,
  customer_phone, customer_address, currency,
  subtotal, total_amount, order_status, payment_status,
  payment_expires_at)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending',
         DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
      [
        orderNumber,
        customer_name,
        customer_email,
        customer_phone,
        customer_address,
        currency,
        subtotal,
        subtotal,
      ]
    );

    dbOrderId = orderResult.insertId;

    // Save product snapshots.
    
for (const item of orderItems) {
  await connection.query(
    `INSERT INTO order_items
     (order_id, product_id, product_name, product_image,
      quantity, unit_price, currency, total_price)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dbOrderId,
      item.product.id,
      item.product.product_name,
      item.product.image,
      item.quantity,
      item.unitPrice,
      currency,
      item.totalPrice,
    ]
  );
}


    // Reserve stock while payment is pending.
    for (const item of orderItems) {
      await connection.query(
        `UPDATE products
         SET quantity = quantity - ?
         WHERE id = ?`,
        [item.quantity, item.product.id]
      );
    }

    // Create Razorpay order using server-calculated amount.
    const razorpayOrder = await razorpay.orders.create({
      amount: toSmallestUnit(subtotal),
      currency,
      receipt: orderNumber,
    });

    await connection.query(
      `UPDATE orders
       SET razorpay_order_id = ?
       WHERE id = ?`,
      [razorpayOrder.id, dbOrderId]
    );

    await connection.commit();

    return {
      order_id: dbOrderId,
      order_number: orderNumber,
      razorpay_order_id: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

export const verifyPaymentSignature = ({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
}) => {
  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return false;
  }

  const generatedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const expected = Buffer.from(generatedSignature, "hex");
  const received = Buffer.from(razorpay_signature, "hex");

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
};


export const fetchAndValidatePayment = async ({
  razorpay_order_id,
  razorpay_payment_id,
}) => {
  // Fetch the actual payment from Razorpay.
  const payment = await razorpay.payments.fetch(
    razorpay_payment_id
  );

  if (!payment) {
    throw new Error("Payment not found in Razorpay.");
  }

  if (payment.order_id !== razorpay_order_id) {
    throw new Error("Payment does not belong to this Razorpay order.");
  }

  if (payment.status !== "captured") {
    throw new Error("Payment has not been captured yet.");
  }

  // Fetch the original database order.
  const [orders] = await pool.query(
    `SELECT * FROM orders WHERE razorpay_order_id = ?`,
    [razorpay_order_id]
  );

  if (orders.length === 0) {
    throw new Error("Order not found.");
  }

  const order = orders[0];
if (order.currency !== "USD") {
  throw new Error("Only USD payments are supported.");
}
  const expectedAmount = Math.round(
    Number(order.total_amount) * 100
  );

  if (
    Number(payment.amount) !== expectedAmount ||
    payment.currency !== order.currency
  ) {
    throw new Error("Payment amount or currency does not match.");
  }

  return {
    payment,
    order,
  };
};
