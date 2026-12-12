import { NextRequest } from "next/server";
import { verifyRazorpaySchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireStudent } from "@/services/auth.service";
import {
  settleRazorpayPayment,
  verifyRazorpayPaymentSignature,
} from "@/services/payment.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const user = await requireStudent(req);
    const body = await req.json();
    const parsed = verifyRazorpaySchema.parse(body);

    const isValid = verifyRazorpayPaymentSignature({
      orderId: parsed.razorpay_order_id,
      paymentId: parsed.razorpay_payment_id,
      signature: parsed.razorpay_signature,
    });

    if (!isValid) {
      throw new AppError(
        "Payment signature verification failed. Access not activated.",
        400,
        "INVALID_PAYMENT_SIGNATURE"
      );
    }

    const result = await settleRazorpayPayment({
      orderId: parsed.razorpay_order_id,
      paymentId: parsed.razorpay_payment_id,
      source: "VERIFY_API",
      ipAddress: getClientIp(req),
    });

    if (result.payment.userId !== user.id) {
      throw new AppError("Payment does not belong to current student.", 403, "FORBIDDEN");
    }

    return jsonOk({
      verified: true,
      alreadyProcessed: result.alreadyProcessed,
      basicAccess: true,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
