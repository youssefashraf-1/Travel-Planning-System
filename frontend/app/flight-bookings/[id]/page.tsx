import { notFound } from "next/navigation";
import { HoldStatus } from "./hold-status";

export default async function HoldPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  return <HoldStatus id={id} />;
}
