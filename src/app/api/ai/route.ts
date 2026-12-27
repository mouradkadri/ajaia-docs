import { z } from "zod";
import { handle, HttpError, json } from "@/lib/http";
import { loadDocForAction, requireUserId } from "@/lib/docs";
import { AI_ACTIONS, AI_MAX_INPUT_CHARS, AiError, aiEnabled, runAi } from "@/lib/ai";
import { createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });

export const GET = handle(async () => {
  await requireUserId();
  return json({ enabled: aiEnabled() });
});

const bodySchema = z.object({
  docId: z.string().min(1),
  action: z.enum(AI_ACTIONS),
  text: z
    .string()
    .trim()
    .min(1, "select some text (or write something) first")
    .max(AI_MAX_INPUT_CHARS, `text is too long for AI (max ${AI_MAX_INPUT_CHARS} characters)`),
});

/** Run a writing action on text from a document the caller can edit. */
export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const { docId, action, text } = bodySchema.parse(await req.json().catch(() => ({})));
  await loadDocForAction(docId, userId, "edit");
  const rl = limiter.check(userId);
  if (!rl.ok) throw new HttpError(429, `Too many AI requests — try again in ${Math.ceil(rl.retryAfterMs / 1000)}s`);
  try {
    return json({ result: await runAi(action, text) });
  } catch (e) {
    if (e instanceof AiError) throw new HttpError(e.status, e.message);
    throw e;
  }
});
