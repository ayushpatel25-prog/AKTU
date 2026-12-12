import { NextRequest } from "next/server";
import { RequestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk, parsePagination } from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { generatePrivateSignedUrl } from "@/services/storage.service";

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdmin(req);
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);
    const statusParam = sp.get("status") as RequestStatus | null;

    const where = statusParam ? { status: statusParam } : {};

    const [requests, total, razorpayPayments] = await Promise.all([
      prisma.accessRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              collegeName: true,
              branch: { select: { code: true, name: true } },
              semester: { select: { name: true } },
            },
          },
          payment: true,
          reviewer: { select: { id: true, name: true } },
        },
      }),
      prisma.accessRequest.count({ where }),
      prisma.payment.findMany({
        where: { paymentGateway: "RAZORPAY" },
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    const requestsWithUrls = await Promise.all(
      requests.map(async (r) => {
        let screenshotUrl: string | null = null;
        if (r.screenshotPath) {
          screenshotUrl = await generatePrivateSignedUrl({
            storagePath: r.screenshotPath,
            userId: admin.id,
            download: false,
            fileName: `payment-proof-${r.id}.png`,
            mimeType: "image/png",
            ttlSeconds: 300,
          }).catch(() => null);
        }
        return { ...r, screenshotUrl };
      })
    );

    return jsonOk({
      requests: requestsWithUrls,
      razorpayPayments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
