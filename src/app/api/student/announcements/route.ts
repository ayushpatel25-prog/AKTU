import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError, jsonOk } from "@/lib/http";
import { getSessionUser } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (user?.isBlocked) {
      throw new AppError("Account suspended", 403, "ACCOUNT_BLOCKED");
    }
    const now = new Date();

    const announcements = await prisma.announcement.findMany({
      where: {
        isActive: true,
        publishDate: { lte: now },
        OR: [{ expiryDate: null }, { expiryDate: { gte: now } }],
        ...(user
          ? {
              AND: [
                {
                  OR: [
                    { targetAudience: "ALL" },
                    ...(user.branchId
                      ? [{ targetAudience: "BRANCH" as const, targetBranchId: user.branchId }]
                      : []),
                    ...(user.semesterId
                      ? [{ targetAudience: "SEMESTER" as const, targetSemesterId: user.semesterId }]
                      : []),
                    ...(user.aiPremium ? [{ targetAudience: "PREMIUM_AI" as const }] : []),
                  ],
                },
              ],
            }
          : { targetAudience: "ALL" }),
      },
      orderBy: [{ priority: "desc" }, { publishDate: "desc" }],
      include: {
        targetBranch: { select: { name: true, code: true } },
        targetSemester: { select: { name: true } },
      },
    });

    return jsonOk({ announcements });
  } catch (err) {
    return handleApiError(err);
  }
}
