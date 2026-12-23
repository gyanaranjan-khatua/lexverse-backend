
import express from "express";
import {
  createPayment,
  verifyPayment,
    handlePaymentWebhook,
} from "./payment.controller.js";

const router = express.Router();

// Create Razorpay order
router.post("/create-order", createPayment);

// Verify Razorpay payment
router.post("/verify-payment", verifyPayment);
router.post("/webhook", handlePaymentWebhook);
export default router;
