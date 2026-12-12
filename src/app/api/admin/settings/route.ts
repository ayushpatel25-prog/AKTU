import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { settingsUpdateSchema } from "@/lib/validations";
import {
  getClientIp,
  handleApiError,
  jsonOk,
  verifySameOrigin,
} from "@/lib/http";
import { requireAdmin } from "@/services/auth.service";
import { DEFAULT_APP_SETTINGS, getAppSettings } from "@/services/settings.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const settings = await getAppSettings();
    const rows = await prisma.appSetting.findMany({ orderBy: { category: "asc" } });
    return jsonOk({ settings, rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const admin = await requireAdmin(req);
    const body = await req.json();
    const parsed = settingsUpdateSchema.parse(body);

    const allowedKeys = new Set(Object.keys(DEFAULT_APP_SETTINGS));

    await prisma.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(parsed)) {
        if (!allowedKeys.has(key)) continue;
        const meta = DEFAULT_APP_SETTINGS[key as keyof typeof DEFAULT_APP_SETTINGS];
        await tx.appSetting.upsert({
          where: { key },
          update: { value: String(value), updatedBy: admin.id },
          create: {
            key,
            value: String(value),
            category: meta.category,
            description: meta.description,
            updatedBy: admin.id,
          },
        });
      }

      await recordAuditLog(
        {
          actorId: admin.id,
          action: "APP_SETTINGS_UPDATED",
          entityType: "AppSetting",
          details: { updatedKeys: Object.keys(parsed).filter((k) => allowedKeys.has(k)) },
          ipAddress: getClientIp(req),
        },
        tx
      );
    });

    const settings = await getAppSettings();
    return jsonOk({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
