import { NextRequest } from "next/server";
import { aiSummarizeSchema } from "@/lib/validations";
import { checkRateLimit } from "@/lib/rate-limit";
import { AppError, handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import { getOrCreateStudentSession } from "@/services/auth.service";
import { executeAiSummarization } from "@/services/gemini.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const user = await getOrCreateStudentSession(req);

    const rl = checkRateLimit(`ai:${user.id}`, 12, 60 * 1000);
    if (!rl.allowed) {
      throw new AppError(
        `Slow down! You can make another AI request in ${rl.retryAfterSeconds}s.`,
        429,
        "AI_RATE_LIMITED"
      );
    }

    const body = await req.json();
    const parsed = aiSummarizeSchema.parse(body);

    const result = await executeAiSummarization({
      userId: user.id,
      text: parsed.text,
      mode: parsed.mode,
      title: parsed.title,
    });

    return jsonOk(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
