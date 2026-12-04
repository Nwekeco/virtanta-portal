import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { ReviseForm } from "@/components/Transcription";
import { requireMe, fmtDate } from "@/lib/page";
import { jobTone, transcribe } from "@/lib/transcribe";
export const dynamic = "force-dynamic";
const STEPS = ["received", "drafting", "in_production", "quality_review", "delivered"];
export default async function TranscriptionJob({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ new?: string }> }) {
  const me = await requireMe();
  if (!me.modules.includes("transcription")) redirect("/");
  const { ref } = await params; const { new: fresh } = await searchParams;
  const r = await transcribe("job", String(me.client.reference), me.user.email, { ref });
  if (r.status === 404) notFound();
  const j = r.body?.job; const ins = r.body?.insights; const langs = (r.body?.languages ?? []) as string[];
  const dl = (format: string, lang?: string) => `/api/transcription/download?ref=${encodeURIComponent(ref)}&format=${format}${lang ? `&lang=${encodeURIComponent(lang)}` : ""}`;
  const at = j ? Math.max(0, STEPS.indexOf(j.status_key === "draft_failed" ? "drafting" : j.status_key === "revision_requested" ? "in_production" : j.status_key)) : 0;
  return <Shell me={me} crumb="Transcription">
    <div className="eyebrow"><Link href="/transcription">Transcription</Link></div>
    {!j ? <div className="empty">This job is not available right now.</div> : <>
      {fresh && <p className="alert ok">Received. Follow progress here; your files appear on this page when it's delivered.</p>}
      <h1>{j.title} <span className={`chip ${jobTone(j.status_key)}`} style={{ verticalAlign: "middle" }}>{j.status}</span></h1>
      <p className="lead">{j.ref} · {j.service_name}{j.target_language ? ` → ${j.target_language}` : ""} · submitted {fmtDate(j.created_at)}{j.due_at && j.status_key !== "delivered" ? ` · due ${fmtDate(j.due_at)}` : ""}</p>
      {j.status_key !== "canceled" && <div className="steps" style={{ display: "flex", gap: 8, margin: "6px 0 18px", flexWrap: "wrap" }}>
        {["Received", "Processing", "Production", "Quality check", "Delivered"].map((s, i) => <span key={s} className={`chip ${i <= at ? "ok" : "g"}`}>{i + 1}. {s}</span>)}</div>}
      {j.status_key === "revision_requested" && j.client_note && <p className="alert warn">Your revision request: {j.client_note}</p>}
      <div className="grid g32">
        <section className="card"><div className="hd"><h2>Downloads</h2></div>
          {j.status_key !== "delivered" ? <p className="muted">Files appear here as soon as the job is delivered.</p> : <>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a className="btn" href={dl("docx")}>Word</a><a className="btn ghost" href={dl("txt")}>Text</a><a className="btn ghost" href={dl("srt")}>SRT captions</a>
              <a className="btn ghost" href={dl("vtt")}>WebVTT</a><a className="btn ghost" href={dl("json")}>JSON (with timings)</a></div>
            {langs.map((l) => <div key={l} style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}><b>{l}</b><a className="btn ghost sm" href={dl("srt", l)}>SRT</a><a className="btn ghost sm" href={dl("vtt", l)}>WebVTT</a></div>)}
            {j.burnin && <p style={{ marginTop: 10 }}>Captioned video: {j.burnin === "ready" ? <a className="btn ghost sm" href={dl("burnin")}>Download MP4</a> : <span className="muted">{j.burnin === "failed" ? "the team is looking into it" : "being prepared"}</span>}</p>}
          </>}
          {ins?.summary && <><h2 style={{ marginTop: 18 }}>Summary</h2><p>{ins.summary}</p>
            {ins.actions?.length ? <><h2>Action items</h2><ul className="list">{ins.actions.map((a: string, k: number) => <li key={k}><span>{a}</span></li>)}</ul></> : null}</>}
          <p className="small muted" style={{ marginTop: 14 }}>{j.minutes ? `${j.minutes} billed minute${j.minutes > 1 ? "s" : ""}. ` : ""}{j.media_available ? "" : "The original recording has been deleted under your retention period; transcripts stay available."}</p>
        </section>
        {j.status_key === "delivered" ? <ReviseForm refNo={j.ref} /> : <section className="card"><h2>What happens next</h2>
          <ul className="list"><li><span>A first draft is produced on Virtanta's servers.</span></li><li><span>For human services, a trained transcriber edits it against the recording.</span></li>
            <li><span>An independent reviewer checks it before it's released to you.</span></li></ul></section>}
      </div></>}
  </Shell>;
}
