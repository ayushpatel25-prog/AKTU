import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError, jsonOk, parsePagination } from "@/lib/http";
import { getSessionUser } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (user?.isBlocked) {
      throw new AppError("Account suspended", 403, "ACCOUNT_BLOCKED");
    }
    const { page, limit, skip } = parsePagination(req.nextUrl.searchParams);

    if (!user) {
      return jsonOk({
        summaries: [],
        pagination: { page, limit, total: 0, totalPages: 1 },
      });
    }

    const [summaries, total] = await Promise.all([
      prisma.aiSummary.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          usage: {
            select: {
              modelName: true,
              inputTokens: true,
              outputTokens: true,
            },
          },
        },
      }),
      prisma.aiSummary.count({ where: { userId: user.id } }),
    ]);

    return jsonOk({
      summaries,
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
