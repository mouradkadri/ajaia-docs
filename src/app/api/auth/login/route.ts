import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { handle, HttpError, json } from "@/lib/http";
import { setSessionCookie } from "@/lib/session";
import { createRateLimiter } from "@/lib/rate-limit";

const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().email("enter a valid email"),
  password: z.string().min(1, "password is required"),
});

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = limiter.check(ip);
  if (!rl.ok) throw new HttpError(429, `Too many sign-in attempts — try again in ${Math.ceil(rl.retryAfterMs / 1000)}s`);
  const { email, password } = bodySchema.parse(await req.json().catch(() => ({})));
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, "Invalid email or password");
  }
  await setSessionCookie(user.id);
  return json({ id: user.id, name: user.name, email: user.email });
});
