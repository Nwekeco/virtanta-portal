import { NextResponse } from "next/server";
import { asUser } from "@/lib/bridge";
import { transcribeDownload } from "@/lib/transcribe";
/** Streams a delivered file from Transcribe to the signed-in client. */
export async function GET(req: Request) {
  const me = await asUser("me");
  if (!me) return NextResponse.redirect(new URL("/login?ended=1", req.url));
  if (!me.ok || !me.body.modules?.includes("transcription")) return NextResponse.json({ error: "Not available." }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const r = await transcribeDownload(String(me.body.client.reference), String(me.body.user.email), sp.get("ref") || "", sp.get("format") || "docx", sp.get("lang"));
  if (!r.ok || !r.body) return NextResponse.json({ error: (await r.json().catch(() => ({})))?.error || "That file isn't available." }, { status: r.status });
  const h = new Headers();
  for (const k of ["content-type", "content-disposition", "content-length"]) { const v = r.headers.get(k); if (v) h.set(k, v); }
  h.set("cache-control", "no-store");
  return new Response(r.body, { headers: h });
}
