import { NextRequest } from "next/server";
import { SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { adminStudentAccessSchema } from "@/lib/validations";
import {
  AppError,
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { getAppSettings } from "@/services/settings.service";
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
    const parsed = adminStudentAccessSchema.parse(body);

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
    }

    const settings = await getAppSettings();
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const updateData: Record<string, unknown> = {};

      if (typeof parsed.basicAccess === "boolean" && parsed.basicAccess !== existing.basicAccess) {
        updateData.basicAccess = parsed.basicAccess;
        if (parsed.basicAccess) {
          updateData.basicAccessGrantedAt = now;
          updateData.basicAccessExpiresAt =
            settings.basic_access_duration_days > 0
              ? new Date(now.getTime() + settings.basic_access_duration_days * 86_400_000)
              : null;

          await tx.subscription.create({
            data: {
              userId: id,
              planType: SubscriptionPlan.BASIC_ACCESS,
              status: SubscriptionStatus.ACTIVE,
              startsAt: now,
              expiresAt: updateData.basicAccessExpiresAt as Date | null,
              grantedBy: admin.id,
            },
          });
        } else {
          updateData.basicAccessExpiresAt = null;
          await tx.subscription.updateMany({
            where: {
              userId: id,
              planType: SubscriptionPlan.BASIC_ACCESS,
              status: SubscriptionStatus.ACTIVE,
            },
            data: { status: SubscriptionStatus.REVOKED },
          });
        }

        await createNotification(
          {
            userId: id,
            title: parsed.basicAccess ? "Basic Access Granted" : "Basic Access Revoked",
            message: parsed.basicAccess
              ? "An administrator granted Basic Access to your account."
              : "Your Basic Access was revoked by an administrator.",
            type: parsed.basicAccess ? "SUCCESS" : "WARNING",
            link: "/dashboard",
          },
          tx
        );

        await recordAuditLog(
          {
            actorId: admin.id,
            targetUserId: id,
            action: parsed.basicAccess ? "ADMIN_GRANT_BASIC_ACCESS" : "ADMIN_REVOKE_BASIC_ACCESS",
            entityType: "User",
            entityId: id,
            details: { note: parsed.note },
            ipAddress: getClientIp(req),
          },
          tx
        );
      }

      if (typeof parsed.aiPremium === "boolean" && parsed.aiPremium !== existing.aiPremium) {
        updateData.aiPremium = parsed.aiPremium;
        updateData.aiPremiumGrantedAt = parsed.aiPremium ? now : null;

        if (parsed.aiPremium) {
          await tx.subscription.create({
            data: {
              userId: id,
              planType: SubscriptionPlan.AI_PREMIUM,
              status: SubscriptionStatus.ACTIVE,
              startsAt: now,
              grantedBy: admin.id,
            },
          });
        } else {
          await tx.subscription.updateMany({
            where: {
              userId: id,
              planType: SubscriptionPlan.AI_PREMIUM,
              status: SubscriptionStatus.ACTIVE,
            },
            data: { status: SubscriptionStatus.REVOKED },
          });
        }

        await createNotification(
          {
            userId: id,
            title: parsed.aiPremium ? "Premium AI Access Activated" : "Premium AI Access Revoked",
            message: parsed.aiPremium
              ? "Your account now has Premium AI Summarizer access!"
              : "Your Premium AI Summarizer access was revoked by an administrator.",
            type: parsed.aiPremium ? "SUCCESS" : "WARNING",
            link: "/dashboard/ai-summarizer",
          },
          tx
        );

        await recordAuditLog(
          {
            actorId: admin.id,
            targetUserId: id,
            action: parsed.aiPremium ? "ADMIN_GRANT_AI_PREMIUM" : "ADMIN_REVOKE_AI_PREMIUM",
            entityType: "User",
            entityId: id,
            details: { note: parsed.note },
            ipAddress: getClientIp(req),
          },
          tx
        );
      }

      if (Object.keys(updateData).length === 0) {
        return existing;
      }

      return tx.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          name: true,
          email: true,
          basicAccess: true,
          aiPremium: true,
          isBlocked: true,
        },
      });
    });

    return jsonOk({ student: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
