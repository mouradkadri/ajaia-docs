import { handle, json } from "@/lib/http";
import { clearSessionCookie } from "@/lib/session";

export const POST = handle(async () => {
  await clearSessionCookie();
  return json({ ok: true });
});
