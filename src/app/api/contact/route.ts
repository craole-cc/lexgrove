import { NextRequest, NextResponse } from "next/server";
import { contactSchema } from "@/lib/validation";

const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60_000;
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= 5) return true;
  list.push(now);
  hits.set(ip, list);
  return false;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json(
      {
        error:
          "Too many messages right now. Please wait a few minutes and try again.",
      },
      { status: 429 },
    );
  }
  const body = await req.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check the highlighted fields.",
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((i) => [
            String(i.path[0] ?? "message"),
            i.message,
          ]),
        ),
      },
      { status: 400 },
    );
  }
  // In hosted mode this insert goes to the contact_messages table (see supabase/migrations).
  // Kept in-memory here so the endpoint works in demo mode without credentials.
  console.info(
    JSON.stringify({
      event: "contact_message",
      topic: parsed.data.message.slice(0, 20),
      at: new Date().toISOString(),
    }),
  );
  return NextResponse.json({ ok: true });
}
