
import cron from "node-cron";
import { expirePendingPayments } from "./payment.expiry.js";

export const startPaymentExpiryScheduler = () => {
  // Run every minute.
  cron.schedule("* * * * *", async () => {
    try {
      const count = await expirePendingPayments();

      if (count > 0) {
        console.log(`${count} expired payment order(s) processed.`);
      }
    } catch (error) {
      console.error("Payment scheduler failed:", error.message);
    }
  });

  console.log("Payment expiry scheduler started.");
};
