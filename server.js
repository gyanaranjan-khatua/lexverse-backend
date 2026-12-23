
import dotenv from "dotenv";
dotenv.config();
import { startPaymentExpiryScheduler } from "./src/modules/payments/payment.scheduler.js";
import app from "./src/app.js";
import { connectDB } from "./src/config/db.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    // Start automatic payment expiry checks.
    startPaymentExpiryScheduler();

    app.listen(PORT, () => {
      console.log(`Lexverse Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
