import { notFound } from "next/navigation";
import { actionLabels, actionPath, isAccountAction, safeReturnPath } from "../../../lib/intent";
import { ResumeAction } from "./resume-action";

export default async function ContinuePage({ params, searchParams }: {
  params: Promise<{ action: string }>;
  searchParams: Promise<{ id?: string; returnId?: string }>;
}) {
  const [{ action }, { id, returnId }] = await Promise.all([params, searchParams]);
  if (!isAccountAction(action) || (action !== "write-post" && typeof id !== "string")) notFound();
  if (returnId !== undefined && (action !== "book-flight" || typeof returnId !== "string")) notFound();
  const path = safeReturnPath(actionPath(action, id, returnId));
  if (!path) notFound();
  return <ResumeAction action={action} title={actionLabels[action]} path={path} id={id} returnId={returnId} />;
}
