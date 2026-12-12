import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, sha256 } from "@/lib/crypto";
import { forgotPasswordSchema } from "@/lib/validations";
import { checkRateLimit } from "@/lib/rate-limit";
import { AppError, getClientIp, handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const ip = getClientIp(req);
    const rl = checkRateLimit(`forgot:${ip}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many password reset requests. Wait ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = await req.json();
    const { email } = forgotPasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, isBlocked: true },
    });

    if (user && !user.isBlocked) {
      const rawToken = generateOpaqueToken(24);
      const tokenHash = sha256(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: tokenHash,
          resetTokenExpiresAt: expiresAt,
        },
      });

      // In production, send via configured transactional email service (Resend/SMTP).
      if (process.env.NODE_ENV !== "production") {
        console.info(`[DEV PASSWORD RESET] ${email} -> /reset-password?token=${rawToken}`);
      }
    }

    // Always return generic message to prevent email enumeration
    return jsonOk({
      message:
        "If an account exists for that email, password reset instructions have been issued.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
