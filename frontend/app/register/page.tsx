import { safeReturnPath } from "../../lib/intent";
import { AuthForm } from "../auth-form";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const { returnTo } = await searchParams;
  return <AuthForm mode="register" returnTo={safeReturnPath(returnTo)} />;
}
