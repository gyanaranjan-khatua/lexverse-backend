
import {
  createPaymentOrder,
  verifyPaymentSignature,
   fetchAndValidatePayment,
} from "./payment.service.js";

import pool from "../../config/db.js";
import crypto from "crypto";
// Create Razorpay payment order
export const createPayment = async (req, res) => {
  try {
    const result = await createPaymentOrder(req.body);

    return res.status(201).json({
      success: true,
      message: "Payment order created successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Create Payment Error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to create payment order.",
    });
  }
};

// Verify Razorpay payment

export const verifyPayment = async (req, res) => {
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    // First verify the Checkout signature.
    const isValid = verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature.",
      });
    }

    // Then verify captured payment directly with Razorpay.
    const { order: verifiedOrder } =
      await fetchAndValidatePayment({
        razorpay_order_id,
        razorpay_payment_id,
      });

    await connection.beginTransaction();
    transactionStarted = true;

  const [orders] = await connection.query(
  `SELECT *,
          (payment_expires_at > NOW()) AS payment_window_open
   FROM orders
   WHERE id = ?
   FOR UPDATE`,
  [verifiedOrder.id]
);

    if (orders.length === 0) {
      throw new Error("Order not found.");
    }

    const order = orders[0];
    if (order.currency !== "USD") {
  throw new Error("Only USD payments are supported.");
}

    // Handle repeated verification safely.
    if (order.payment_status === "paid") {
      if (order.razorpay_payment_id !== razorpay_payment_id) {
        throw new Error("A different payment is already recorded for this order.");
      }

      await connection.commit();
      transactionStarted = false;

      return res.status(200).json({
        success: true,
        message: "Payment already verified.",
        data: {
          order_id: order.id,
          order_number: order.order_number,
          payment_status: "paid",
        },
      });
    }

 if (
  order.payment_status !== "pending" ||
  order.order_status !== "pending" ||
  Number(order.payment_window_open) !== 1
) {
  throw new Error(
    "This order has expired. Please create a new order."
  );
}

    await connection.query(
      `UPDATE orders
       SET payment_status = 'paid',
           order_status = 'confirmed',
           razorpay_payment_id = ?,
           paid_at = NOW()
       WHERE id = ?`,
      [razorpay_payment_id, order.id]
    );

    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully.",
      data: {
        order_id: order.id,
        order_number: order.order_number,
        payment_status: "paid",
      },
    });
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }

    console.error("Verify Payment Error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to verify payment.",
    });
  } finally {
    connection.release();
  }
};




export const handlePaymentWebhook = async (req, res) => {
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"];

    if (!webhookSecret) {
      return res.status(500).json({
        success: false,
        message: "Webhook secret is not configured.",
      });
    }

    if (!signature || !Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook request.",
      });
    }

    // Verify webhook signature.
    const generatedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(req.body)
      .digest("hex");

    const expected = Buffer.from(generatedSignature, "hex");
    const received = Buffer.from(signature, "hex");

    if (
      expected.length !== received.length ||
      !crypto.timingSafeEqual(expected, received)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature.",
      });
    }

    const event = JSON.parse(req.body.toString("utf8"));

    // Handle captured payments only.
    // Configure payment.captured in Razorpay Dashboard.
    if (event.event !== "payment.captured") {
      return res.status(200).json({
        success: true,
        message: "Event acknowledged.",
      });
    }

    const payment = event.payload?.payment?.entity;

    if (
      !payment?.id ||
      !payment?.order_id ||
      payment.status !== "captured"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment information.",
      });
    }

    await connection.beginTransaction();
    transactionStarted = true;

    // Lock the order before updating it.
    const [orders] = await connection.query(
      `SELECT *,
              (payment_expires_at > NOW()) AS payment_window_open
       FROM orders
       WHERE razorpay_order_id = ?
       FOR UPDATE`,
      [payment.order_id]
    );

    if (orders.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const order = orders[0];
    if (order.currency !== "USD") {
  await connection.rollback();
  transactionStarted = false;

  return res.status(400).json({
    success: false,
    message: "Only USD payments are supported.",
  });
}

    // Validate amount and currency.
    const expectedAmount = Math.round(
      Number(order.total_amount) * 100
    );

    if (
      Number(payment.amount) !== expectedAmount ||
      payment.currency !== order.currency
    ) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Payment amount or currency mismatch.",
      });
    }

    // Prevent duplicate or conflicting payment processing.
    if (order.payment_status === "paid") {
      if (order.razorpay_payment_id !== payment.id) {
        await connection.rollback();
        transactionStarted = false;

        return res.status(409).json({
          success: false,
          message: "A different payment is already recorded.",
        });
      }

      await connection.commit();
      transactionStarted = false;

      return res.status(200).json({
        success: true,
        message: "Payment already processed.",
      });
    }

    // Reject expired or cancelled orders.
    if (
      order.payment_status !== "pending" ||
      order.order_status !== "pending" ||
      Number(order.payment_window_open) !== 1
    ) {
      await connection.rollback();
      transactionStarted = false;

      // A captured payment for an expired order needs reconciliation.
      console.error(
        "Captured payment requires reconciliation:",
        payment.id,
        order.order_number
      );

      return res.status(200).json({
        success: true,
        message: "Event received. Payment requires reconciliation.",
      });
    }

    // Confirm the order.
    await connection.query(
      `UPDATE orders
       SET payment_status = 'paid',
           order_status = 'confirmed',
           razorpay_payment_id = ?,
           paid_at = NOW()
       WHERE id = ?`,
      [payment.id, order.id]
    );

    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Payment webhook processed successfully.",
    });

  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }

    console.error("Razorpay Webhook Error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });

  } finally {
    connection.release();
  }
};

