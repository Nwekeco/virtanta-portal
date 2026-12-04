import { NextResponse } from "next/server";
import { asUser } from "@/lib/bridge";
import { limited } from "@/lib/limit";
import { transcribe } from "@/lib/transcribe";
const OPS = new Set(["ticket", "create", "revise"]);
/** Transcription actions from portal pages, as the signed-in user, for their own company only. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const op = String(b.op || "");
  if (!OPS.has(op)) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  if (limited(req, `tr-${op}`, 60, 60 * 60_000)) return NextResponse.json({ error: "Too many requests in a short time. Please try again later." }, { status: 429 });
  const me = await asUser("me");
  if (!me) return NextResponse.json({ error: "Session ended." }, { status: 401 });
  if (!me.ok || !me.body.modules?.includes("transcription")) return NextResponse.json({ error: "Transcription is not part of your services." }, { status: 403 });
  const { op: _o, client: _c, user: _u, ...payload } = b;
  const r = await transcribe(op, String(me.body.client.reference), String(me.body.user.email), payload);
  return NextResponse.json(r.body, { status: r.status });
}
