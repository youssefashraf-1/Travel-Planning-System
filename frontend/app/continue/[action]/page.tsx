import { notFound } from "next/navigation";
import { actionLabels, isAccountAction, safeReturnPath } from "../../../lib/intent";
import { ResumeAction } from "./resume-action";

export default async function ContinuePage({ params, searchParams }: {
  params: Promise<{ action: string }>;
  searchParams: Promise<{ id?: string }>;
}) {
  const [{ action }, { id }] = await Promise.all([params, searchParams]);
  if (!isAccountAction(action) || (action !== "write-post" && typeof id !== "string")) notFound();
  const path = safeReturnPath(`/continue/${action}${typeof id === "string" ? `?id=${encodeURIComponent(id)}` : ""}`);
  if (!path) notFound();
  return <ResumeAction action={action} title={actionLabels[action]} path={path} id={id} />;
}
