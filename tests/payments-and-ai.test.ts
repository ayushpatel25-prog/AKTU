import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInMemoryPrisma } from "./helpers/in-memory-prisma";
import { generateOpaqueToken, hmacSha256Hex, sha256 } from "@/lib/crypto";
import { executeAiSummarization } from "@/services/gemini.service";
import { validateUploadBuffer } from "@/services/storage.service";

let mockDb: ReturnType<typeof createInMemoryPrisma>;

vi.mock("@/lib/prisma", () => ({
  get prisma() {
    return mockDb;
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: () => {},
    get: () => undefined,
  }),
}));

import { POST as verifyPaymentPost } from "@/app/api/payments/verify/route";
import { POST as webhookPost } from "@/app/api/payments/webhook/route";
import { POST as accessRequestPost } from "@/app/api/access-requests/route";
import { SESSION_COOKIE_NAME } from "@/services/auth.service";

describe("Payments, Webhook Idempotency, Gemini AI Quota & File Security (Scenarios 5-10)", () => {
  let studentId: string;
  let studentToken: string;

  beforeEach(async () => {
    mockDb = createInMemoryPrisma();
    process.env.RAZORPAY_KEY_SECRET = "test_rzp_secret_123456";
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret_123456";

    const student = await mockDb.user.create({
      data: {
        name: "Riya Verma",
        email: "riya@aktu.ac.in",
        passwordHash: "hash",
        role: "STUDENT",
        basicAccess: false,
        aiPremium: false,
        isBlocked: false,
      },
    });
    studentId = student.id;
    studentToken = generateOpaqueToken(16);
    await mockDb.session.create({
      data: {
        userId: studentId,
        tokenHash: sha256(studentToken),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
  });

  it("5. Pending manual UPI payment request does NOT grant basic access until admin approves", async () => {
    const payment = await mockDb.payment.create({
      data: {
        userId: studentId,
        amount: 20,
        paymentGateway: "MANUAL_UPI",
        transactionReference: "UTR1234567890",
        paymentStatus: "PENDING",
      },
    });
    await mockDb.accessRequest.create({
      data: {
        userId: studentId,
        paymentId: payment.id,
        transactionReference: "UTR1234567890",
        screenshotPath: "payment-proofs/proof.png",
        status: "PENDING",
      },
    });

    const user = await mockDb.user.findUnique({ where: { id: studentId } });
    expect(user.basicAccess).toBe(false);
  });

  it("6. Invalid Razorpay payment signature is rejected and access remains locked", async () => {
    await mockDb.payment.create({
      data: {
        userId: studentId,
        amount: 20,
        paymentGateway: "RAZORPAY",
        gatewayOrderId: "order_test_001",
        paymentStatus: "PENDING",
      },
    });

    const headers = new Headers({
      "Content-Type": "application/json",
      cookie: `${SESSION_COOKIE_NAME}=${studentToken}`,
    });
    const req = new NextRequest("http://localhost:3000/api/payments/verify", {
      method: "POST",
      headers,
      body: JSON.stringify({
        razorpay_order_id: "order_test_001",
        razorpay_payment_id: "pay_test_001",
        razorpay_signature: "0000invalid_signature_0000",
      }),
    });

    const res = await verifyPaymentPost(req);
    expect(res.status).toBe(400);
    const user = await mockDb.user.findUnique({ where: { id: studentId } });
    expect(user.basicAccess).toBe(false);
  });

  it("7. Duplicate payment webhook does not activate access or create duplicate subscriptions twice", async () => {
    await mockDb.payment.create({
      data: {
        userId: studentId,
        amount: 20,
        paymentGateway: "RAZORPAY",
        gatewayOrderId: "order_webhook_001",
        paymentStatus: "PENDING",
      },
    });

    const payload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_webhook_001",
            order_id: "order_webhook_001",
          },
        },
      },
    });
    const sig = hmacSha256Hex(payload, process.env.RAZORPAY_WEBHOOK_SECRET!);

    const res1 = await webhookPost(
      new NextRequest("http://localhost:3000/api/payments/webhook", {
        method: "POST",
        headers: { "x-razorpay-signature": sig },
        body: payload,
      })
    );
    expect(res1.status).toBe(200);
    const j1 = await res1.json();
    expect(j1.data.alreadyProcessed).toBe(false);

    // Second duplicate webhook delivery
    const res2 = await webhookPost(
      new NextRequest("http://localhost:3000/api/payments/webhook", {
        method: "POST",
        headers: { "x-razorpay-signature": sig },
        body: payload,
      })
    );
    expect(res2.status).toBe(200);
    const j2 = await res2.json();
    expect(j2.data.alreadyProcessed).toBe(true);

    const subs = await mockDb.subscription.findMany({ where: { userId: studentId } });
    expect(subs.length).toBe(1);
  });

  it("8, 9 & 10. Student gets 4 free AI summaries, 5th is rejected, and failed Gemini requests never consume attempts", async () => {
    const sampleNotes =
      "Normalization in DBMS reduces data redundancy. 1NF ensures atomic values, 2NF removes partial dependencies, and 3NF removes transitive dependencies.";

    const okGemini = async () => ({
      summaryText: "## Normalization Summary\n- 1NF, 2NF, 3NF.",
      inputTokens: 45,
      outputTokens: 20,
      modelName: "gemini-2.5-flash",
    });

    const failingGemini = async () => {
      throw new Error("Simulated Gemini 503 timeout");
    };

    // Use 2 successful attempts
    await executeAiSummarization({ userId: studentId, text: sampleNotes, mode: "EXAM_ORIENTED" }, okGemini);
    await executeAiSummarization({ userId: studentId, text: sampleNotes, mode: "SHORT_SUMMARY" }, okGemini);

    // Simulate 2 failed Gemini calls — must NOT consume free attempts
    await expect(
      executeAiSummarization({ userId: studentId, text: sampleNotes, mode: "BULLET_POINTS" }, failingGemini)
    ).rejects.toThrow();
    await expect(
      executeAiSummarization({ userId: studentId, text: sampleNotes, mode: "EASY_LANGUAGE" }, failingGemini)
    ).rejects.toThrow();

    // Student still has 2 remaining free attempts (3rd & 4th succeed)
    const r3 = await executeAiSummarization(
      { userId: studentId, text: sampleNotes, mode: "QUICK_REVISION" },
      okGemini
    );
    expect(r3.quota.remainingFree).toBe(1);

    const r4 = await executeAiSummarization(
      { userId: studentId, text: sampleNotes, mode: "IMPORTANT_QUESTIONS" },
      okGemini
    );
    expect(r4.quota.remainingFree).toBe(0);

    // 5th attempt MUST be rejected
    await expect(
      executeAiSummarization({ userId: studentId, text: sampleNotes, mode: "DETAILED_SUMMARY" }, okGemini)
    ).rejects.toThrow(/used all your free AI summaries/i);
  });

  it("Prevents concurrent free AI requests from bypassing the 4-summary limit", async () => {
    const sampleNotes = "Operating system process scheduling algorithms include FCFS, SJF, and Round Robin.";
    const slowGemini = async () => {
      await new Promise((r) => setTimeout(r, 30));
      return {
        summaryText: "OS scheduling summary",
        inputTokens: 20,
        outputTokens: 10,
        modelName: "gemini-2.5-flash",
      };
    };

    // Fire 6 parallel requests simultaneously when limit is 4
    const results = await Promise.allSettled(
      Array.from({ length: 6 }).map(() =>
        executeAiSummarization({ userId: studentId, text: sampleNotes, mode: "SHORT_SUMMARY" }, slowGemini)
      )
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(4);
    expect(rejected.length).toBe(2);
  });

  it("Rejects disguised executable uploaded with a .pdf filename (magic-byte MIME check)", () => {
    const fakePdfBuffer = Buffer.from("MZ\x90\x00This is an executable disguised as PDF");
    expect(() =>
      validateUploadBuffer({
        buffer: fakePdfBuffer,
        declaredMime: "application/pdf",
        fileName: "notes.pdf",
        allowedMimes: ["application/pdf"],
        maxSizeBytes: 5 * 1024 * 1024,
      })
    ).toThrow(/signature/i);
  });

  it("Allows guest student to submit access request with ONLY name and payment screenshot (no login, remains PENDING)", async () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const fd = new FormData();
    fd.append("name", "Aman Kumar");
    fd.append("screenshot", new File([pngHeader], "upi.png", { type: "image/png" }));

    const req = new NextRequest("http://localhost:3000/api/access-requests", {
      method: "POST",
      body: fd,
    });
    const res = await accessRequestPost(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.data.accessRequest.status).toBe("PENDING");

    const createdUser = mockDb._tables.user.find((u: any) => u.name === "Aman Kumar");
    expect(createdUser).toBeDefined();
    expect(createdUser.basicAccess).toBe(false);
  });
});
