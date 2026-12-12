import Razorpay from "razorpay";
import { PaymentGateway, PaymentPurpose, PaymentStatus, SubscriptionPlan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/http";
import { hmacSha256Hex, timingSafeEqualHex } from "@/lib/crypto";
import { isRazorpayConfigured } from "@/lib/env";
import { getAppSettings } from "@/services/settings.service";
import { createNotification, recordAuditLog } from "@/services/audit.service";

export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const keySecret = params.secret ?? process.env.RAZORPAY_KEY_SECRET ?? "";
  if (!keySecret) return false;
  const body = `${params.orderId}|${params.paymentId}`;
  const expected = hmacSha256Hex(body, keySecret);
  return timingSafeEqualHex(params.signature, expected);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret ?? process.env.RAZORPAY_WEBHOOK_SECRET ?? "";
  if (!secret || !params.signature) return false;
  const expected = hmacSha256Hex(params.rawBody, secret);
  return timingSafeEqualHex(params.signature, expected);
}

export async function createRazorpayOrderForBasicAccess(userId: string) {
  const settings = await getAppSettings();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, basicAccess: true, isBlocked: true },
  });

  if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  if (user.isBlocked) throw new AppError("Account is blocked", 403, "ACCOUNT_BLOCKED");
  if (user.basicAccess) {
    throw new AppError("Basic access is already active on your account.", 409, "ALREADY_ACTIVE");
  }

  if (!isRazorpayConfigured()) {
    throw new AppError(
      "Razorpay credentials are not configured on the server. Use Manual UPI or configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
      503,
      "RAZORPAY_NOT_CONFIGURED"
    );
  }

  const amountInr = settings.basic_access_price;
  const amountPaise = amountInr * 100;

  const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  });

  const order = await razorpay.orders.create({
    amount: amountPaise,
    currency: "INR",
    receipt: `aktu_${userId.slice(-8)}_${Date.now()}`,
    notes: {
      userId,
      purpose: "BASIC_ACCESS",
    },
  });

  const payment = await prisma.payment.create({
    data: {
      userId,
      amount: amountInr,
      currency: "INR",
      paymentGateway: PaymentGateway.RAZORPAY,
      gatewayOrderId: order.id,
      paymentStatus: PaymentStatus.PENDING,
      purpose: PaymentPurpose.BASIC_ACCESS,
    },
  });

  return {
    paymentId: payment.id,
    orderId: order.id,
    amount: amountPaise,
    amountInr,
    currency: "INR",
    keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID!,
    prefill: {
      name: user.name,
      email: user.email,
    },
  };
}

/**
 * Idempotently activates Basic Access once a Razorpay payment is cryptographically verified.
 */
export async function settleRazorpayPayment(params: {
  orderId: string;
  paymentId: string;
  source: "VERIFY_API" | "WEBHOOK";
  ipAddress?: string | null;
}) {
  const settings = await getAppSettings();

  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { gatewayOrderId: params.orderId },
    });

    if (!payment) {
      throw new AppError("Payment order not found", 404, "ORDER_NOT_FOUND");
    }

    // Idempotency guard: if already captured with same or any paymentId, do not process twice
    if (payment.paymentStatus === PaymentStatus.CAPTURED) {
      return { alreadyProcessed: true, payment };
    }

    const existingGatewayPayment = await tx.payment.findUnique({
      where: { gatewayPaymentId: params.paymentId },
    });
    if (existingGatewayPayment && existingGatewayPayment.id !== payment.id) {
      throw new AppError("Duplicate gateway payment ID detected", 409, "DUPLICATE_PAYMENT");
    }

    const now = new Date();
    const expiresAt =
      settings.basic_access_duration_days > 0
        ? new Date(now.getTime() + settings.basic_access_duration_days * 86_400_000)
        : null;

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        gatewayPaymentId: params.paymentId,
        paymentStatus: PaymentStatus.CAPTURED,
        verifiedAt: now,
      },
    });

    await tx.user.update({
      where: { id: payment.userId },
      data: {
        basicAccess: true,
        basicAccessGrantedAt: now,
        basicAccessExpiresAt: expiresAt,
      },
    });

    await tx.subscription.create({
      data: {
        userId: payment.userId,
        planType: SubscriptionPlan.BASIC_ACCESS,
        status: "ACTIVE",
        startsAt: now,
        expiresAt,
        paymentId: payment.id,
      },
    });

    await createNotification(
      {
        userId: payment.userId,
        title: "Basic Access Activated",
        message: "Your ₹20 payment was verified! Full AKTU study materials are now unlocked.",
        type: "SUCCESS",
        link: "/dashboard/notes",
      },
      tx
    );

    await recordAuditLog(
      {
        actorId: payment.userId,
        targetUserId: payment.userId,
        action: "RAZORPAY_PAYMENT_VERIFIED",
        entityType: "Payment",
        entityId: payment.id,
        details: {
          orderId: params.orderId,
          paymentId: params.paymentId,
          source: params.source,
        },
        ipAddress: params.ipAddress,
      },
      tx
    );

    return { alreadyProcessed: false, payment: updatedPayment };
  });
}
