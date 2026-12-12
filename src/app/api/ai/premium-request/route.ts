import { NextRequest } from "next/server";
import { RequestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { premiumRequestSchema } from "@/lib/validations";
import { AppError, getClientIp, handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { getOrCreateStudentSession } from "@/services/auth.service";
import { getAppSettings } from "@/services/settings.service";
import { createNotification, recordAuditLog } from "@/services/audit.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const user = await getOrCreateStudentSession(req);
    const settings = await getAppSettings();

    if (!settings.premium_ai_enabled) {
      throw new AppError(
        "Premium AI requests are currently paused by the administrator.",
        403,
        "PREMIUM_AI_DISABLED"
      );
    }

    if (user.aiPremium) {
      throw new AppError("You already have Premium AI access.", 409, "ALREADY_PREMIUM");
    }

    const pending = await prisma.premiumRequest.findFirst({
      where: { userId: user.id, status: RequestStatus.PENDING },
    });
    if (pending) {
      throw new AppError(
        "You already have a pending Premium AI access request.",
        409,
        "PENDING_PREMIUM_REQUEST"
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = premiumRequestSchema.parse(body);

    const request = await prisma.premiumRequest.create({
      data: {
        userId: user.id,
        requestNote: parsed.requestNote || null,
        status: RequestStatus.PENDING,
      },
    });

    await createNotification({
      userId: user.id,
      title: "Premium AI Request Submitted",
      message:
        "Your request for Premium AI Summarizer access has been sent to the admin team for review.",
      type: "INFO",
      link: "/dashboard/requests",
    });

    await recordAuditLog({
      actorId: user.id,
      targetUserId: user.id,
      action: "PREMIUM_AI_REQUEST_SUBMITTED",
      entityType: "PremiumRequest",
      entityId: request.id,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ premiumRequest: request }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
