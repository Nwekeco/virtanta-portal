"use client";
import { useMemo, useRef, useState } from "react";

type Svc = { id: string; name: string; mode: string; rate: number; unit: string; human: boolean; turnaround_hours: number };
type Addon = { id: string; name: string; rate: number; human_only: boolean; modes: string[] | null; note: string | null };
async function act(op: string, body: Record<string, unknown>) {
  const r = await fetch("/api/transcription", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op, ...body }) });
  if (r.status === 401) { location.href = "/login?ended=1"; throw new Error("Session ended."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "That didn't work. Please try again.");
  return j;
}
const LANGS: [string, string][] = [["auto", "Detect automatically"], ["en", "English"], ["fr", "French"], ["de", "German"], ["es", "Spanish"], ["pt", "Portuguese"], ["it", "Italian"],
  ["nl", "Dutch"], ["yo", "Yoruba"], ["ha", "Hausa"], ["sw", "Swahili"], ["ar", "Arabic"], ["zh", "Chinese"], ["hi", "Hindi"]];
const when = (h: number) => (h <= 2 ? "within about an hour" : h < 24 ? `within ${h} hours` : `within ${Math.round(h / 24)} day${h >= 48 ? "s" : ""}`);

/** New transcription: the file goes straight to Virtanta Transcribe (with progress), then the job is created. */
export function NewTranscription({ services, addons }: { services: Svc[]; addons: Addon[] }) {
  const [file, setFile] = useState<File | null>(null), [svcId, setSvc] = useState(services.find((s) => s.id === "tr_verified")?.id ?? services[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]), [langs, setLangs] = useState(""), [pct, setPct] = useState<number | null>(null);
  const [res, setRes] = useState<{ ok: boolean; text: string } | null>(null), [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const svc = services.find((s) => s.id === svcId);
  const allowed = addons.filter((a) => (!a.human_only || svc?.human) && (!a.modes || a.modes.includes(svc?.mode ?? "")) && a.id !== "tra_extra_lang");
  const est = useMemo(() => {
    if (!svc) return null;
    const per = svc.rate + allowed.filter((a) => picked.includes(a.id)).reduce((n, a) => n + a.rate, 0);
    return `$${per.toFixed(2)} per ${svc.unit === "minute" ? "audio minute" : svc.unit}${langs.trim() ? ` + $0.29/min per extra language` : ""}`;
  }, [svc, allowed, picked, langs]);

  const upload = (f: File, ticket: string, url: string) => new Promise<string>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${url}?t=${encodeURIComponent(ticket)}&name=${encodeURIComponent(f.name)}`);
    x.setRequestHeader("content-type", f.type || "application/octet-stream");
    x.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
    x.onload = () => { const j = JSON.parse(x.responseText || "{}"); x.status === 200 ? resolve(j.token) : reject(new Error(j.error || `Upload failed (${x.status})`)); };
    x.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    x.send(f);
  });

  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setRes(null);
    if (!file) return setRes({ ok: false, text: "Choose an audio or video file." });
    if (file.size > 2 * 1024 ** 3) return setRes({ ok: false, text: "Files can be up to 2 GB. For larger files, message the team." });
    const fd = new FormData(e.currentTarget);
    try {
      setPct(0);
      const t = await act("ticket", {});
      const token = await upload(file, t.ticket, t.url);
      const r = await act("create", { upload: token, service: svcId, title: fd.get("title"), language: fd.get("language"), target_language: fd.get("target_language"),
        instructions: fd.get("instructions"), addons: picked.filter((p) => allowed.some((a) => a.id === p)),
        extra_languages: svc?.mode === "translation" ? langs.split(",").map((x) => x.trim()).filter(Boolean) : [] });
      location.href = `/transcription/${r.job.ref}?new=1`;
    } catch (err) { setPct(null); setRes({ ok: false, text: (err as Error).message }); }
  }

  return <form className="card" onSubmit={go}><h2>New transcription</h2>
    {res && <p className={`alert ${res.ok ? "ok" : "bad"}`}>{res.text}</p>}
    <div onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) setFile(f); }}
      style={{ border: `2px dashed ${over ? "#3B82C4" : "#CBD5E1"}`, borderRadius: 12, padding: 22, textAlign: "center", cursor: "pointer", marginBottom: 14, background: over ? "#F8FBFF" : undefined }}>
      {file ? <><b>{file.name}</b> · {(file.size / 1e6).toFixed(1)} MB</> : <span className="muted">Drop an audio or video file here, or click to choose (up to 2 GB)</span>}
      <input ref={input} type="file" accept="audio/*,video/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
    </div>
    {pct != null && <p className="small muted">Uploading securely… {pct}%</p>}
    <label className="field"><span>Service</span><select value={svcId} onChange={(e) => setSvc(e.target.value)}>
      {services.map((s) => <option key={s.id} value={s.id}>{s.name} — ${s.rate}/{s.unit === "minute" ? "min" : s.unit}, {when(s.turnaround_hours)}</option>)}</select></label>
    <label className="field"><span>Title (optional)</span><input name="title" maxLength={200} placeholder="Defaults to the file name" /></label>
    <label className="field"><span>Spoken language</span><select name="language" defaultValue="auto">{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
    {svc?.mode === "translation" && <>
      <label className="field"><span>Translate into</span><input name="target_language" required placeholder="e.g. English, French" /></label>
      <label className="field"><span>Extra subtitle languages (optional, comma-separated)</span><input value={langs} onChange={(e) => setLangs(e.target.value)} placeholder="e.g. Spanish, Yoruba" /></label></>}
    {!!allowed.length && <div className="field"><span>Enhancements (optional)</span>
      {allowed.map((a) => <label key={a.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "4px 0", fontWeight: 400 }}>
        <input type="checkbox" style={{ width: "auto", marginTop: 3 }} checked={picked.includes(a.id)}
          onChange={(e) => setPicked((p) => e.target.checked ? [...p.filter((x) => !(a.id.startsWith("tra_rush") && x.startsWith("tra_rush"))), a.id] : p.filter((x) => x !== a.id))} />
        <span>{a.name} <span className="muted">+${a.rate.toFixed(2)}/min{a.note ? ` · ${a.note}` : ""}</span></span></label>)}</div>}
    <label className="field"><span>Notes for the team (optional)</span><textarea name="instructions" rows={3} maxLength={4000} placeholder="Speaker names, spellings, what to leave out, formatting…" /></label>
    {est && <p className="small muted">List price: {est}. Billed on your monthly invoice at your contracted rates; plan minutes are used first.</p>}
    <button className="btn" disabled={pct != null || !file}>{pct != null ? "Uploading…" : "Submit recording"}</button>
    <p className="small muted" style={{ marginTop: 10 }}>By submitting you confirm you're authorised to share this recording and that anyone recorded has been told where required.</p>
  </form>;
}

export function ReviseForm({ refNo }: { refNo: string }) {
  const [note, setNote] = useState(""), [busy, setBusy] = useState(false), [res, setRes] = useState<{ ok: boolean; text: string } | null>(null);
  return <form className="card" onSubmit={async (e) => { e.preventDefault(); setBusy(true);
    try { await act("revise", { ref: refNo, note }); setRes({ ok: true, text: "Sent. The team will correct it and send it back through quality review." }); setTimeout(() => location.reload(), 1200); }
    catch (err) { setRes({ ok: false, text: (err as Error).message }); } finally { setBusy(false); } }}>
    <h2>Something not right?</h2>
    {res && <p className={`alert ${res.ok ? "ok" : "bad"}`}>{res.text}</p>}
    <label className="field"><span>Tell us what to change</span><textarea required rows={4} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Speaker 2 is Ada Okafor; at 12:40 the figure is 4.2 million" /></label>
    <button className="btn ghost" disabled={busy || !note.trim()}>{busy ? "Sending…" : "Request a revision"}</button></form>;
}
