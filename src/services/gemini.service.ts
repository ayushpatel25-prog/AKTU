import { AiSummaryMode, AiUsageStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/http";
import { generateOpaqueToken } from "@/lib/crypto";
import { getAppSettings } from "@/services/settings.service";

export interface GeminiClientResult {
  summaryText: string;
  inputTokens: number;
  outputTokens: number;
  modelName: string;
}

export type GeminiCaller = (params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
}) => Promise<GeminiClientResult>;

const MODE_INSTRUCTIONS: Record<AiSummaryMode, string> = {
  SHORT_SUMMARY:
    "Write a concise, high-impact summary in 150-250 words suitable for quick AKTU semester exam recall. Keep all core definitions and technical keywords intact.",
  DETAILED_SUMMARY:
    "Write a comprehensive, structured university-exam answer summary organized into clear Markdown headings and sub-sections. Cover definitions, working principles, advantages/disadvantages, and key equations or examples present in the source text.",
  EXAM_ORIENTED:
    "Produce an AKTU university exam-oriented summary (10-mark answer style). Use simple, clear English. Preserve exact technical terms and important definitions. Organize into logical Markdown headings, highlight key points in bold, include a quick 'Exam Tip / Key Takeaways' section, and do NOT invent facts unsupported by the provided material.",
  BULLET_POINTS:
    "Convert the study material into clean, hierarchical bullet points grouped by topic headings so a student can scan and memorize rapidly.",
  EASY_LANGUAGE:
    "Explain the concepts in very simple, beginner-friendly English without losing technical accuracy. Define every technical term clearly and use short sentences.",
  IMPORTANT_QUESTIONS:
    "Extract and generate the most likely AKTU semester exam questions (both 2-mark short questions and 10-mark long questions) directly grounded in the provided notes, along with brief crisp model answers.",
  QUICK_REVISION:
    "Create a last-minute 1-page quick revision cheat sheet containing key definitions, formulas/syntax, comparisons, and memory hooks strictly from the text.",
};

export function buildExamPrompt(mode: AiSummaryMode, text: string) {
  const systemInstruction = [
    "You are an expert AKTU (Dr. A.P.J. Abdul Kalam Technical University) engineering & academic tutor.",
    "The student is preparing for university semester examinations.",
    "Rules:",
    "1. Use simple, clear English.",
    "2. Preserve important definitions and exact technical terms.",
    "3. Organize output cleanly with Markdown headings and bullet points.",
    "4. Do NOT add unsupported facts, fake citations, or fabricated formulas.",
    "5. Keep the output structured and easy to revise.",
    `Mode instruction: ${MODE_INSTRUCTIONS[mode]}`,
  ].join("\n");

  const userPrompt = `Study Material to Process:\n\n${text}`;
  return { systemInstruction, userPrompt };
}

export function estimateGeminiCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  // Approximate standard Gemini Flash / Pro pricing per 1M tokens (USD)
  const isPro = model.toLowerCase().includes("pro");
  const inputRate = isPro ? 1.25 / 1_000_000 : 0.075 / 1_000_000;
  const outputRate = isPro ? 5.0 / 1_000_000 : 0.3 / 1_000_000;
  return Number((inputTokens * inputRate + outputTokens * outputRate).toFixed(6));
}

export async function callGoogleGeminiApi(params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
}): Promise<GeminiClientResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError(
      "Google Gemini API key is not configured on the server. Set GEMINI_API_KEY in environment variables.",
      503,
      "GEMINI_NOT_CONFIGURED"
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35_000);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: params.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 2048,
        },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `Gemini API returned HTTP ${res.status}`;
      throw new AppError(`AI service error: ${msg}`, 502, "GEMINI_UPSTREAM_ERROR");
    }

    const summaryText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("")
        .trim() || "";

    if (!summaryText) {
      throw new AppError(
        "Gemini returned an empty response. Please try again with clearer notes.",
        502,
        "GEMINI_EMPTY_RESPONSE"
      );
    }

    const inputTokens = Number(data?.usageMetadata?.promptTokenCount || 0);
    const outputTokens = Number(data?.usageMetadata?.candidatesTokenCount || 0);

    return {
      summaryText,
      inputTokens,
      outputTokens,
      modelName: params.model,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new AppError("Gemini AI request timed out. Please try again.", 504, "GEMINI_TIMEOUT");
    }
    throw new AppError("Failed to communicate with Gemini AI service.", 502, "GEMINI_NETWORK_ERROR");
  } finally {
    clearTimeout(timeout);
  }
}

export async function getUserAiQuotaStatus(userId: string) {
  const [user, settings, successfulCount, dailyCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, aiPremium: true, isBlocked: true, role: true },
    }),
    getAppSettings(),
    prisma.aiUsage.count({
      where: { userId, status: AiUsageStatus.SUCCESS },
    }),
    prisma.aiUsage.count({
      where: {
        userId,
        status: AiUsageStatus.SUCCESS,
        createdAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
        },
      },
    }),
  ]);

  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  const freeLimit = settings.free_ai_limit;
  const isPremium = user.aiPremium || user.role === "ADMIN";
  const remainingFree = isPremium ? null : Math.max(0, freeLimit - successfulCount);
  const dailyRemaining = Math.max(0, settings.ai_daily_limit - dailyCount);

  return {
    isPremium,
    freeLimit,
    freeUsed: successfulCount,
    remainingFree,
    dailyLimit: settings.ai_daily_limit,
    dailyUsed: dailyCount,
    dailyRemaining,
    maxInputChars: settings.max_input_chars,
    premiumAiEnabled: settings.premium_ai_enabled,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  };
}

/**
 * Atomically reserves an AI slot (preventing concurrent free-limit bypass), calls Gemini,
 * and marks the attempt SUCCESS or FAILED (failed calls never consume a free attempt).
 */
export async function executeAiSummarization(
  params: {
    userId: string;
    text: string;
    mode: AiSummaryMode;
    title?: string;
  },
  geminiCaller: GeminiCaller = callGoogleGeminiApi
) {
  const settings = await getAppSettings();

  if (params.text.length > settings.max_input_chars) {
    throw new AppError(
      `Input exceeds maximum allowed length of ${settings.max_input_chars} characters.`,
      400,
      "INPUT_TOO_LONG"
    );
  }

  const requestId = generateOpaqueToken(12);
  const modelName = settings.gemini_model;

  // Step 1: Atomic reservation inside SERIALIZABLE transaction so concurrent requests cannot race past free_ai_limit
  await prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: params.userId },
        select: { id: true, aiPremium: true, isBlocked: true, role: true },
      });

      if (!user) {
        throw new AppError("Account not found", 404, "USER_NOT_FOUND");
      }
      if (user.isBlocked) {
        throw new AppError("Your account is blocked.", 403, "ACCOUNT_BLOCKED");
      }

      const isPremium = user.aiPremium || user.role === "ADMIN";
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      // Clean up stale IN_PROGRESS rows older than 2 minutes
      await tx.aiUsage.updateMany({
        where: {
          userId: params.userId,
          status: AiUsageStatus.IN_PROGRESS,
          createdAt: { lt: new Date(Date.now() - 120_000) },
        },
        data: {
          status: AiUsageStatus.FAILED,
          errorMessage: "Stale in-flight request timed out",
        },
      });

      if (isPremium) {
        const dailyActive = await tx.aiUsage.count({
          where: {
            userId: params.userId,
            status: { in: [AiUsageStatus.SUCCESS, AiUsageStatus.IN_PROGRESS] },
            createdAt: { gte: startOfDay },
          },
        });
        if (dailyActive >= settings.ai_daily_limit) {
          throw new AppError(
            `Daily fair-use AI limit (${settings.ai_daily_limit}) reached. Try again tomorrow.`,
            429,
            "AI_DAILY_LIMIT_REACHED"
          );
        }
      } else {
        const activeOrSuccessful = await tx.aiUsage.count({
          where: {
            userId: params.userId,
            status: { in: [AiUsageStatus.SUCCESS, AiUsageStatus.IN_PROGRESS] },
          },
        });
        if (activeOrSuccessful >= settings.free_ai_limit) {
          throw new AppError(
            "You have used all your free AI summaries. Request Premium AI Access to continue.",
            403,
            "AI_FREE_LIMIT_REACHED"
          );
        }
      }

      await tx.aiUsage.create({
        data: {
          userId: params.userId,
          requestId,
          modelName,
          mode: params.mode,
          status: AiUsageStatus.IN_PROGRESS,
        },
      });
    },
    { isolationLevel: "Serializable" }
  );

  // Step 2: Call Gemini outside the transaction lock
  const { systemInstruction, userPrompt } = buildExamPrompt(params.mode, params.text);

  try {
    const result = await geminiCaller({
      model: modelName,
      systemInstruction,
      userPrompt,
    });

    const estimatedCost = estimateGeminiCostUsd(
      result.modelName,
      result.inputTokens,
      result.outputTokens
    );

    const summaryTitle =
      params.title?.trim() ||
      params.text.split("\n")[0]?.slice(0, 60).trim() ||
      "AKTU Study Summary";

    const [usage, summary] = await prisma.$transaction(async (tx) => {
      const updatedUsage = await tx.aiUsage.update({
        where: { requestId },
        data: {
          status: AiUsageStatus.SUCCESS,
          modelName: result.modelName,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
          estimatedCost,
        },
      });

      const createdSummary = await tx.aiSummary.create({
        data: {
          userId: params.userId,
          usageId: updatedUsage.id,
          title: summaryTitle,
          mode: params.mode,
          inputExcerpt: params.text.slice(0, 280),
          summaryOutput: result.summaryText,
        },
      });

      return [updatedUsage, createdSummary];
    });

    const quota = await getUserAiQuotaStatus(params.userId);
    return { summary, usage, quota };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Gemini request failed";
    await prisma.aiUsage
      .update({
        where: { requestId },
        data: {
          status: AiUsageStatus.FAILED,
          errorMessage: errorMessage.slice(0, 300),
        },
      })
      .catch(() => {});

    throw err;
  }
}
