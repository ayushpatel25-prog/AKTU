import { NextRequest } from "next/server";
import { PaymentGateway, PaymentPurpose, PaymentStatus, RequestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, getClientIp, handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { getOrCreateStudentSession } from "@/services/auth.service";
import { getAppSettings } from "@/services/settings.service";
import { uploadPrivateFile, validateUploadBuffer } from "@/services/storage.service";
import { createNotification, recordAuditLog } from "@/services/audit.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);

    const formData = await req.formData();
    const name = String(formData.get("name") || "").trim();
    const rawRef = String(formData.get("transactionReference") || "").trim();
    const file = formData.get("screenshot");

    if (name.length < 2 || name.length > 100) {
      throw new AppError("Please enter your full name (at least 2 characters).", 400, "INVALID_NAME");
    }

    if (!(file instanceof File)) {
      throw new AppError("Payment screenshot is required.", 400, "MISSING_SCREENSHOT");
    }

    const user = await getOrCreateStudentSession(req, name);

    if (user.basicAccess) {
      throw new AppError("Basic access is already active on this browser.", 409, "ALREADY_ACTIVE");
    }

    const pendingExisting = await prisma.accessRequest.findFirst({
      where: { userId: user.id, status: RequestStatus.PENDING },
    });
    if (pendingExisting) {
      throw new AppError(
        "Your payment screenshot is already submitted and awaiting admin approval.",
        409,
        "PENDING_REQUEST_EXISTS"
      );
    }

    const transactionReference =
      rawRef.length >= 4 ? rawRef.slice(0, 64) : `UPI-${Date.now().toString().slice(-8)}`;

    const settings = await getAppSettings();
    const buffer = Buffer.from(await file.arrayBuffer());
    const validated = validateUploadBuffer({
      buffer,
      declaredMime: file.type,
      fileName: file.name,
      allowedMimes: ["image/png", "image/jpeg", "image/webp"],
      maxSizeBytes: Math.min(5, settings.max_upload_size_mb) * 1024 * 1024,
    });

    const { storagePath } = await uploadPrivateFile({
      folder: "payment-proofs",
      buffer,
      fileName: validated.safeFileName,
      mimeType: validated.realMime,
    });

    // IMPORTANT: Never activate basicAccess automatically on screenshot upload!
    const created = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          userId: user.id,
          amount: settings.basic_access_price,
          currency: "INR",
          paymentGateway: PaymentGateway.MANUAL_UPI,
          transactionReference,
          paymentStatus: PaymentStatus.PENDING,
          purpose: PaymentPurpose.BASIC_ACCESS,
        },
      });

      const accessRequest = await tx.accessRequest.create({
        data: {
          userId: user.id,
          paymentId: payment.id,
          transactionReference,
          screenshotPath: storagePath,
          status: RequestStatus.PENDING,
        },
      });

      await createNotification(
        {
          userId: user.id,
          title: "Payment Screenshot Received",
          message: `Thank you, ${name}. Your payment screenshot is awaiting admin approval.`,
          type: "INFO",
          link: "/dashboard/requests",
        },
        tx
      );

      await recordAuditLog(
        {
          actorId: user.id,
          targetUserId: user.id,
          action: "ACCESS_REQUEST_SUBMITTED",
          entityType: "AccessRequest",
          entityId: accessRequest.id,
          details: { name, transactionReference, amount: settings.basic_access_price },
          ipAddress: getClientIp(req),
        },
        tx
      );

      return accessRequest;
    });

    return jsonOk({ accessRequest: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
