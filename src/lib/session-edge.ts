import { jwtVerify } from "jose";

/** Edge-safe subset of session.ts (no next/headers), used by middleware. */
export const SESSION_COOKIE = "ajaia_session";

export async function verifySession(token: string | undefined): Promise<string | null> {
  const s = process.env.SESSION_SECRET;
  if (!token || !s) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(s));
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
