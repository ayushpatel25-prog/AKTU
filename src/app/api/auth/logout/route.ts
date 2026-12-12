import { NextRequest } from "next/server";
import { handleApiError, jsonOk, verifySameOrigin } from "@/lib/http";
import {
  clearSessionCookie,
  revokeSessionToken,
  SESSION_COOKIE_NAME,
} from "@/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    verifySameOrigin(req);
    const rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    await revokeSessionToken(rawToken);
    await clearSessionCookie();
    return jsonOk({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
