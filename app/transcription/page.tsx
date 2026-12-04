import Link from "next/link";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { NewTranscription } from "@/components/Transcription";
import { requireMe, fmtDate } from "@/lib/page";
import { jobTone, money, transcribe } from "@/lib/transcribe";
export const dynamic = "force-dynamic";
export default async function Transcription() {
  const me = await requireMe();
  if (!me.modules.includes("transcription")) redirect("/");
  const r = await transcribe("summary", String(me.client.reference), me.user.email);
  const d = r.body as any; const jobs = (d?.jobs ?? []) as any[];
  const open = jobs.filter((j) => !["delivered", "canceled"].includes(j.status_key)).length;
  const minutes = (d?.month ?? []).reduce((n: number, m: any) => n + m.minutes, 0);
  return <Shell me={me} crumb="Transcription">
    <div className="eyebrow">Virtanta Transcriptions</div><h1>Transcription</h1>
    <p className="lead">Upload recordings for transcripts, captions or subtitles. Everything is processed on Virtanta's own servers and checked by our team before it's delivered.</p>
    {!r.ok ? <div className="empty">{d?.error || "Transcription is not available right now. Please try again shortly or message support."}</div> : <>
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card kpi"><div className="h">In progress</div><div className="n">{open}</div><div className="m">Jobs being worked on</div></div>
        <div className="card kpi"><div className="h">Delivered this month</div><div className="n">{(d.month ?? []).reduce((n: number, m: any) => n + m.jobs, 0)}</div><div className="m">Ready to download</div></div>
        <div className="card kpi"><div className="h">Minutes this month</div><div className="n">{minutes.toLocaleString("en-US")}</div><div className="m">Delivered audio and video</div></div>
        <div className="card kpi"><div className="h">Need it live or a document?</div><div className="m" style={{ marginTop: 8 }}>Live captioning and document translation are booked with the team. <Link href="/support">Message us</Link>.</div></div>
      </div>
      <div className="grid g32">
        <section className="card tablecard"><div className="hd"><h2>Your jobs</h2></div>
          {jobs.length === 0 ? <div className="empty" style={{ margin: 20 }}>No recordings yet. Upload your first one to get started.</div> :
          <table><thead><tr><th>Job</th><th>Service</th><th className="num">Minutes</th><th>Submitted</th><th>Status</th></tr></thead>
            <tbody>{jobs.map((j) => <tr key={j.ref}><td><Link href={`/transcription/${j.ref}`}><b>{j.ref}</b></Link><div className="small muted">{j.title}</div></td>
              <td>{j.service_name}{j.target_language ? <div className="small muted">→ {j.target_language}</div> : null}</td><td className="num">{j.minutes ?? "—"}</td>
              <td>{fmtDate(j.created_at)}</td><td><span className={`chip ${jobTone(j.status_key)}`}>{j.status}</span></td></tr>)}</tbody></table>}
        </section>
        <NewTranscription services={d.services} addons={d.addons} />
      </div>
      <section className="card" style={{ marginTop: 18 }}><h2>Services and list prices</h2>
        <table><tbody>{(d.services as any[]).map((s) => <tr key={s.id}><td>{s.name}</td><td className="num">{money(s.rate, s.unit)}</td></tr>)}
          {(d.arranged as any[]).map((s) => <tr key={s.id}><td>{s.name} <span className="small muted">· {s.note}</span></td><td className="num">{money(s.rate, s.unit)}</td></tr>)}</tbody></table>
        <p className="small muted" style={{ marginTop: 8 }}>Your invoice uses the rates in your agreement; plan minutes are used before any per-minute charge.</p></section>
    </>}
  </Shell>;
}
