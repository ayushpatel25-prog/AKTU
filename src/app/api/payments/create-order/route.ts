import { NextRequest } from "next/server";
import { handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { getOrCreateStudentSession } from "@/services/auth.service";
import { createRazorpayOrderForBasicAccess } from "@/services/payment.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const body = await req.json().catch(() => ({}));
    const user = await getOrCreateStudentSession(req, body?.name);
    const orderData = await createRazorpayOrderForBasicAccess(user.id);
    return jsonOk(orderData, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
