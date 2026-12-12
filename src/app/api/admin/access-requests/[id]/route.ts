import { NextRequest } from "next/server";
import { PaymentStatus, RequestStatus, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { adminReviewRequestSchema } from "@/lib/validations";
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
    const parsed = adminReviewRequestSchema.parse(body);

    const accessRequest = await prisma.accessRequest.findUnique({
      where: { id },
      include: { payment: true },
    });

    if (!accessRequest) {
      throw new AppError("Access request not found", 404, "REQUEST_NOT_FOUND");
    }

    if (accessRequest.status === RequestStatus.APPROVED && parsed.status === RequestStatus.APPROVED) {
      throw new AppError("This request has already been approved.", 409, "ALREADY_APPROVED");
    }

    const settings = await getAppSettings();
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const reqRecord = await tx.accessRequest.update({
        where: { id },
        data: {
          status: parsed.status,
          adminNote: parsed.adminNote || null,
          reviewedBy: admin.id,
          reviewedAt: now,
        },
      });

      if (parsed.status === RequestStatus.APPROVED) {
        const expiresAt =
          settings.basic_access_duration_days > 0
            ? new Date(now.getTime() + settings.basic_access_duration_days * 86_400_000)
            : null;

        if (accessRequest.paymentId) {
          await tx.payment.update({
            where: { id: accessRequest.paymentId },
            data: {
              paymentStatus: PaymentStatus.CAPTURED,
              verifiedAt: now,
            },
          });
        }

        await tx.user.update({
          where: { id: accessRequest.userId },
          data: {
            basicAccess: true,
            basicAccessGrantedAt: now,
            basicAccessExpiresAt: expiresAt,
          },
        });

        await tx.subscription.create({
          data: {
            userId: accessRequest.userId,
            planType: SubscriptionPlan.BASIC_ACCESS,
            status: SubscriptionStatus.ACTIVE,
            startsAt: now,
            expiresAt,
            grantedBy: admin.id,
            paymentId: accessRequest.paymentId,
          },
        });

        await createNotification(
          {
            userId: accessRequest.userId,
            title: "Basic Access Approved!",
            message:
              "Your UPI payment has been verified. All AKTU Notes, PYQs, and Short Notes are now unlocked.",
            type: "SUCCESS",
            link: "/dashboard/notes",
          },
          tx
        );
      } else {
        if (accessRequest.paymentId) {
          await tx.payment.update({
            where: { id: accessRequest.paymentId },
            data: { paymentStatus: PaymentStatus.FAILED },
          });
        }

        await createNotification(
          {
            userId: accessRequest.userId,
            title:
              parsed.status === RequestStatus.RESUBMIT_REQUIRED
                ? "Payment Proof Resubmission Needed"
                : "Access Request Rejected",
            message:
              parsed.adminNote ||
              "Your payment proof could not be verified. Please check your UTR and resubmit.",
            type: "WARNING",
            link: "/dashboard/requests",
          },
          tx
        );
      }

      await recordAuditLog(
        {
          actorId: admin.id,
          targetUserId: accessRequest.userId,
          action: `ACCESS_REQUEST_${parsed.status}`,
          entityType: "AccessRequest",
          entityId: id,
          details: { adminNote: parsed.adminNote, transactionReference: accessRequest.transactionReference },
          ipAddress: getClientIp(req),
        },
        tx
      );

      return reqRecord;
    });

    return jsonOk({ accessRequest: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
