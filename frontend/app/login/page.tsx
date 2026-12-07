import { safeReturnPath } from "../../lib/intent";
import { AuthForm } from "../auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; returnTo?: string }>;
}) {
  const { reason, returnTo } = await searchParams;
  return <AuthForm mode="login" expired={reason === "expired"} deactivated={reason === "deactivated"} returnTo={safeReturnPath(returnTo)} />;
}
