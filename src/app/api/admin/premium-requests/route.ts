import { NextRequest } from "next/server";
import { RequestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk, parsePagination } from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const sp = req.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp);
    const statusParam = sp.get("status") as RequestStatus | null;

    const where = statusParam ? { status: statusParam } : {};

    const [requests, total] = await Promise.all([
      prisma.premiumRequest.findMany({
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
              basicAccess: true,
              aiPremium: true,
              branch: { select: { code: true, name: true } },
              semester: { select: { name: true } },
              _count: { select: { aiUsages: true } },
            },
          },
          reviewer: { select: { id: true, name: true } },
        },
      }),
      prisma.premiumRequest.count({ where }),
    ]);

    return jsonOk({
      requests,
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
