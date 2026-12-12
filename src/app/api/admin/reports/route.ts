import { NextRequest } from "next/server";
import { PaymentStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);

    const [
      paymentsByGateway,
      materialsByType,
      studentsByBranch,
      recentCapturedPayments,
      topMaterials,
    ] = await Promise.all([
      prisma.payment.groupBy({
        by: ["paymentGateway", "paymentStatus"],
        _count: { id: true },
        _sum: { amount: true },
      }),
      prisma.studyMaterial.groupBy({
        by: ["materialType"],
        _count: { id: true },
        _sum: { viewCount: true, downloadCount: true },
      }),
      prisma.user.groupBy({
        by: ["branchId"],
        where: { role: UserRole.STUDENT },
        _count: { id: true },
      }),
      prisma.payment.findMany({
        where: { paymentStatus: PaymentStatus.CAPTURED },
        orderBy: { verifiedAt: "desc" },
        take: 30,
        include: {
          user: { select: { name: true, email: true, collegeName: true } },
        },
      }),
      prisma.studyMaterial.findMany({
        orderBy: { viewCount: "desc" },
        take: 10,
        select: {
          id: true,
          title: true,
          materialType: true,
          viewCount: true,
          downloadCount: true,
          subject: { select: { code: true, name: true } },
        },
      }),
    ]);

    const branches = await prisma.branch.findMany({ select: { id: true, code: true, name: true } });
    const branchMap = new Map(branches.map((b) => [b.id, b]));

    return jsonOk({
      paymentsByGateway,
      materialsByType,
      studentsByBranch: studentsByBranch.map((s) => ({
        branch: s.branchId ? branchMap.get(s.branchId) : { code: "UNASSIGNED", name: "Unassigned" },
        count: s._count.id,
      })),
      recentCapturedPayments,
      topMaterials,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
