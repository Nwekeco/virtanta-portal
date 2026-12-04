import "server-only";

/** Virtanta Transcribe (transcription.virtanta.com), server to server for the signed-in client only. */
const base = () => (process.env.TRANSCRIBE_URL || "https://transcription.virtanta.com").replace(/\/$/, "");
const secret = () => process.env.TRANSCRIBE_PORTAL_SECRET || "";
export const transcribeConfigured = () => secret().length >= 32;

export async function transcribe(op: string, client: string, user: string, payload: Record<string, unknown> = {}) {
  if (!transcribeConfigured()) return { ok: false, status: 503, body: { error: "Transcription is being connected. Please try again shortly." } as any };
  try {
    const r = await fetch(`${base()}/api/portal`, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000),
      headers: { authorization: `Bearer ${secret()}`, "content-type": "application/json" }, body: JSON.stringify({ op, client, user, ...payload }) });
    return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) as any };
  } catch { return { ok: false, status: 502, body: { error: "Transcription is not reachable right now." } as any }; }
}
export async function transcribeDownload(client: string, user: string, ref: string, format: string, lang?: string | null) {
  const q = new URLSearchParams({ client, user, ref, format, ...(lang ? { lang } : {}) });
  return fetch(`${base()}/api/portal/download?${q}`, { cache: "no-store", headers: { authorization: `Bearer ${secret()}` }, signal: AbortSignal.timeout(10 * 60_000) });
}
export const jobTone = (k: string) => (k === "delivered" ? "ok" : k === "canceled" ? "g" : k === "revision_requested" ? "bad" : "warn");
export const money = (n: number, unit: string) => `$${n < 1 ? n.toFixed(2) : n.toFixed(2).replace(/\.00$/, "")}/${unit === "minute" ? "min" : unit}`;
