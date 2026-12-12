import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { requireAuthenticatedUser } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthenticatedUser(req);
    const notifications = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return jsonOk({ notifications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const user = await requireAuthenticatedUser(req);
    await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
    return jsonOk({ markedRead: true });
  } catch (err) {
    return handleApiError(err);
  }
}
