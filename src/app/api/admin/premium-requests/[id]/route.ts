import { NextRequest } from "next/server";
import { RequestStatus, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { adminReviewPremiumSchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { createNotification, recordAuditLog } from "@/services/audit.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminReviewPremiumSchema.parse(body);

    const existing = await prisma.premiumRequest.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Premium AI request not found", 404, "REQUEST_NOT_FOUND");
    }

    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const reqRecord = await tx.premiumRequest.update({
        where: { id },
        data: {
          status: parsed.status,
          adminNote: parsed.adminNote || null,
          reviewedBy: admin.id,
          reviewedAt: now,
        },
      });

      if (parsed.status === RequestStatus.APPROVED) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            aiPremium: true,
            aiPremiumGrantedAt: now,
          },
        });

        await tx.subscription.create({
          data: {
            userId: existing.userId,
            planType: SubscriptionPlan.AI_PREMIUM,
            status: SubscriptionStatus.ACTIVE,
            startsAt: now,
            grantedBy: admin.id,
          },
        });

        await createNotification(
          {
            userId: existing.userId,
            title: "Premium AI Access Approved!",
            message:
              "Your Premium AI Summarizer request has been approved. Enjoy unlimited exam-ready AI summaries!",
            type: "SUCCESS",
            link: "/dashboard/ai-summarizer",
          },
          tx
        );
      } else {
        await createNotification(
          {
            userId: existing.userId,
            title: "Premium AI Request Update",
            message:
              parsed.adminNote || "Your Premium AI request was not approved at this time.",
            type: "WARNING",
            link: "/dashboard/requests",
          },
          tx
        );
      }

      await recordAuditLog(
        {
          actorId: admin.id,
          targetUserId: existing.userId,
          action: `PREMIUM_REQUEST_${parsed.status}`,
          entityType: "PremiumRequest",
          entityId: id,
          details: { adminNote: parsed.adminNote },
          ipAddress: getClientIp(req),
        },
        tx
      );

      return reqRecord;
    });

    return jsonOk({ premiumRequest: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
