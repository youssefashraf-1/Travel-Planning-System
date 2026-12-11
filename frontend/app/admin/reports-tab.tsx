"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { contentLabel, dateTime, manage, query, type ContentType, type Page } from "../../lib/admin";
import { ConfirmButton } from "../_components/confirm-button";
import { Pager } from "../_components/pager";
import { refreshPublicPost } from "../_actions/revalidate-post";

type ReportStatus = "open" | "dismissed" | "content_hidden" | "content_deleted";
interface Report { id: string; reporterId: string; targetType: ContentType; targetId: string; reason: string; status: ReportStatus; createdAt: string }
type Content = Record<string, unknown> & { _id: string; hiddenAt?: string };

const reportStatus: Record<ReportStatus, string> = { open: "Open", dismissed: "Dismissed", content_hidden: "Content hidden", content_deleted: "Content deleted" };
const text = (value: unknown) => (typeof value === "string" ? value : undefined);

/** Where the item lives on the site, so the admin can see it in context. */
function publicPath(type: ContentType, content: Content) {
  if (type === "post") return `/community/posts/${content._id}`;
  if (type === "itinerary") return `/explore/${content._id}`;
  if (type === "comment" && text(content.postId)) return `/community/posts/${text(content.postId)}`;
  if (type === "review" && text(content.hotelId)) return `/hotels/${text(content.hotelId)}`;
  return undefined;
}

/** GEN-10: the stored item, hidden or not, with direct hide and delete. */
function ContentView({ type, id, changed, actions = true }: { type: ContentType; id: string; changed: (text: string) => void; actions?: boolean }) {
  const [content, setContent] = useState<Content | null>();
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { setContent((await manage<{ content: Content }>(`/api/admin/content/${type}/${id}`)).content); }
    catch (caught) { setContent(null); setError(caught instanceof Error ? caught.message : "Could not load the content."); }
  }, [type, id]);
  useEffect(() => { void load(); }, [load]);

  async function moderate(action: "hide" | "delete") {
    if (action === "hide") await manage(`/api/admin/content/${type}/${id}/hide`, "PATCH", { confirm: true });
    else await manage(`/api/admin/content/${type}/${id}`, "DELETE", { confirm: true });
    if (type === "post") await refreshPublicPost(id);
    changed(action === "hide" ? `${contentLabel[type]} hidden. Only its author and administrators can see it now.` : `${contentLabel[type]} deleted.`);
    if (action === "hide") await load(); else setContent(null);
  }

  if (content === undefined) return <p className="muted" role="status">Loading…</p>;
  if (content === null) return <p className="muted" role="status">{error || "This content no longer exists."}</p>;
  const title = text(content.title);
  const body = text(content.body) ?? text(content.description);
  const path = publicPath(type, content);
  return <div className="content-preview">
    <p>
      <span className="badge">{contentLabel[type]}</span>{" "}
      {content.hiddenAt ? <span className="badge status-suspended">Hidden</span> : <span className="badge status-active">Visible</span>}
      {text(content.status) && <> <span className="badge">{text(content.status)}</span></>}
      {text(content.visibility) && <> <span className="badge">{text(content.visibility)}</span></>}
      {typeof content.rating === "number" && <> <span className="badge">{content.rating} / 5</span></>}
    </p>
    {title && <h3>{title}</h3>}
    {body && <p className="preview-body">{body.length > 600 ? `${body.slice(0, 600)}…` : body}</p>}
    {path && !content.hiddenAt && <p><Link href={path}>Open on the site</Link></p>}
    {actions && <div className="row-actions">
      {!content.hiddenAt && <ConfirmButton label="Hide" title={`Hide this ${type}?`} confirmLabel="Yes, hide" onConfirm={() => moderate("hide")}
        message="Other users will no longer see it. Its author and administrators still can. Open reports about it are resolved." />}
      <ConfirmButton label="Delete" title={`Delete this ${type}?`} onConfirm={() => moderate("delete")}
        message="This removes it permanently, with its images and any comments and likes on a post. It cannot be undone." />
    </div>}
  </div>;
}

/** GEN-10: open the item behind a report and resolve it. */
function ReportItem({ report, resolved }: { report: Report; resolved: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  async function resolve(action: "dismiss" | "hide" | "delete") {
    await manage(`/api/admin/reports/${report.id}/resolve`, "POST", { action, confirm: true });
    if (action !== "dismiss" && report.targetType === "post") await refreshPublicPost(report.targetId);
    resolved(action === "dismiss" ? "Report dismissed; the content stays as it is." : action === "hide" ? "Content hidden and the report resolved." : "Content deleted and the report resolved.");
  }
  const noun = contentLabel[report.targetType].toLowerCase();
  return <li className="notice report-item">
    <p><span className="badge">{contentLabel[report.targetType]}</span> <span className="badge">{reportStatus[report.status]}</span> <span className="muted">Reported {dateTime(report.createdAt)}</span></p>
    <p><strong>Reason:</strong> {report.reason}</p>
    <button type="button" className="link-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close preview" : "Preview reported content"}</button>
    {open && <ContentView type={report.targetType} id={report.targetId} changed={resolved} actions={false} />}
    {report.status === "open" && <div className="row-actions">
      <ConfirmButton label="Dismiss" title="Dismiss this report?" confirmLabel="Yes, dismiss" className="link-button"
        message={`The ${noun} stays visible. The reporter cannot report it again.`} onConfirm={() => resolve("dismiss")} />
      <ConfirmButton label={`Hide ${noun}`} title={`Hide this ${noun}?`} confirmLabel="Yes, hide"
        message="Other users will no longer see it; its author and administrators still can. Other open reports about it are resolved too." onConfirm={() => resolve("hide")} />
      <ConfirmButton label={`Delete ${noun}`} title={`Delete this ${noun}?`}
        message="It is removed permanently. This cannot be undone." onConfirm={() => resolve("delete")} />
    </div>}
  </li>;
}

/** GEN-10: moderate any item by its link or id, without a report. */
function DirectModeration() {
  const [target, setTarget] = useState<{ type: ContentType; id: string }>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const id = String(fields.get("target") ?? "").match(/[a-f\d]{24}/i)?.[0];
    setMessage("");
    if (!id) return setError("Paste the item's link or its 24-character id.");
    setError("");
    setTarget({ type: fields.get("type") as ContentType, id });
  }
  return <details className="notice admin-create">
    <summary>Moderate content directly</summary>
    <form className="inline-form" onSubmit={find}>
      <label className="auth-field inline-field">Type<select name="type" defaultValue="post">
        {(Object.keys(contentLabel) as ContentType[]).map((t) => <option key={t} value={t}>{contentLabel[t]}</option>)}
      </select></label>
      <label className="auth-field inline-field">Link or id<input name="target" required placeholder="/community/posts/…" /></label>
      <button>Find</button>
    </form>
    {error && <p className="field-error" role="alert">{error}</p>}
    {message && <p className="notice" role="status">{message}</p>}
    {target && <ContentView key={`${target.type}-${target.id}`} type={target.type} id={target.id} changed={setMessage} />}
  </details>;
}

/** GEN-09, GEN-10: the reports queue, open first. */
export function ReportsTab() {
  const [status, setStatus] = useState<ReportStatus>("open");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<Report>>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError("");
    try { setList(await manage<Page<Report>>(`/api/admin/reports${query({ status, page })}`)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load the reports."); }
  }, [status, page]);
  useEffect(() => { void load(); }, [load]);

  const resolved = (text: string) => { setMessage(text); void load(); };

  return <section aria-label="Reports and content">
    <DirectModeration />
    <label className="auth-field inline-field">Reports<select value={status} onChange={(e) => { setStatus(e.target.value as ReportStatus); setPage(1); setMessage(""); }}>
      {(Object.keys(reportStatus) as ReportStatus[]).map((s) => <option key={s} value={s}>{reportStatus[s]}</option>)}
    </select></label>
    {message && <p className="notice" role="status">{message}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {list?.items.length === 0 && <p className="muted">{status === "open" ? "No open reports. Everything has been reviewed." : "No reports."}</p>}
    {list && list.items.length > 0 && <ul className="report-list">{list.items.map((r) => <ReportItem key={r.id} report={r} resolved={resolved} />)}</ul>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
