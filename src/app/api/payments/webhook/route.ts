import { NextRequest } from "next/server";
import { AppError, getClientIp, handleApiError, jsonOk } from "@/lib/http";
import {
  settleRazorpayPayment,
  verifyRazorpayWebhookSignature,
} from "@/services/payment.service";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") || "";

    const valid = verifyRazorpayWebhookSignature({ rawBody, signature });
    if (!valid) {
      throw new AppError("Invalid webhook signature", 401, "INVALID_WEBHOOK_SIGNATURE");
    }

    const event = JSON.parse(rawBody);
    if (event?.event === "payment.captured") {
      const entity = event?.payload?.payment?.entity;
      const orderId = entity?.order_id;
      const paymentId = entity?.id;

      if (orderId && paymentId) {
        const result = await settleRazorpayPayment({
          orderId,
          paymentId,
          source: "WEBHOOK",
          ipAddress: getClientIp(req),
        });
        return jsonOk({
          received: true,
          settled: true,
          alreadyProcessed: result.alreadyProcessed,
        });
      }
    }

    return jsonOk({ received: true, settled: false });
  } catch (err) {
    return handleApiError(err);
  }
}
