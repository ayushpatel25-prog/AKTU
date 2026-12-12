import { NextRequest } from "next/server";
import { AiUsageStatus, PaymentStatus, RequestStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);

    const [
      totalStudents,
      activeStudents,
      approvedStudents,
      pendingAccessRequests,
      rejectedAccessRequests,
      pendingPremiumRequests,
      premiumAiUsers,
      totalAiRequests,
      revenueAgg,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count({ where: { role: UserRole.STUDENT } }),
      prisma.user.count({ where: { role: UserRole.STUDENT, isBlocked: false } }),
      prisma.user.count({ where: { role: UserRole.STUDENT, basicAccess: true } }),
      prisma.accessRequest.count({ where: { status: RequestStatus.PENDING } }),
      prisma.accessRequest.count({ where: { status: RequestStatus.REJECTED } }),
      prisma.premiumRequest.count({ where: { status: RequestStatus.PENDING } }),
      prisma.user.count({ where: { role: UserRole.STUDENT, aiPremium: true } }),
      prisma.aiUsage.count({
        where: { status: { in: [AiUsageStatus.SUCCESS, AiUsageStatus.FAILED] } },
      }),
      prisma.payment.aggregate({
        where: { paymentStatus: PaymentStatus.CAPTURED },
        _sum: { amount: true },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 12,
        include: {
          actor: { select: { id: true, name: true, email: true, role: true } },
          targetUser: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return jsonOk({
      stats: {
        totalStudents,
        activeStudents,
        approvedStudents,
        pendingAccessRequests,
        rejectedRequests: rejectedAccessRequests,
        pendingPremiumRequests,
        totalVerifiedRevenue: revenueAgg._sum.amount ?? 0,
        premiumAiUsers,
        totalAiRequests,
      },
      recentActivity: recentAuditLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
