import { notFound } from "next/navigation";
import { roleRoutes } from "../../../lib/auth";
import { safeReturnPath } from "../../../lib/intent";
import { AccountHome } from "./account-home";

export default async function AccountPage({ params, searchParams }: { params: Promise<{ role: string }>; searchParams: Promise<{ returnTo?: string }> }) {
  const [{ role }, { returnTo }] = await Promise.all([params, searchParams]);
  const route = Object.values(roleRoutes).find(({ path }) => path === role);
  if (!route) notFound();
  return <AccountHome path={route.path} title={route.title} returnTo={safeReturnPath(returnTo)} />;
}
