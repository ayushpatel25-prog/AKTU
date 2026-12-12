import { NextRequest, NextResponse } from "next/server";
import { handleApiError, AppError } from "@/lib/http";
import { requireAuthenticatedUser } from "@/services/auth.service";
import { readLocalPrivateFile, verifySignedFileToken } from "@/services/storage.service";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthenticatedUser(req);
    const token = req.nextUrl.searchParams.get("token");
    if (!token) {
      throw new AppError("Missing signed token", 403, "FORBIDDEN");
    }

    const payload = verifySignedFileToken(token);
    if (payload.userId !== user.id && user.role !== "ADMIN") {
      throw new AppError("You are not authorized to access this private file.", 403, "FORBIDDEN");
    }

    const fileBuffer = await readLocalPrivateFile(payload.storagePath).catch(() => {
      throw new AppError("Private file not found", 404, "FILE_NOT_FOUND");
    });

    const disposition = payload.download ? "attachment" : "inline";
    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": payload.mimeType,
        "Content-Disposition": `${disposition}; filename="${payload.fileName}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
