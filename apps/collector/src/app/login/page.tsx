// SPDX-License-Identifier: AGPL-3.0-only
import { notFound, redirect } from "next/navigation";
import { LoginForm } from "@/components/dashboard/LoginForm";
import { getDashboardMode } from "@/lib/dashboard-guard";
import { isDashboardSessionAuthenticated } from "@/lib/dashboard-session";

export const dynamic = "force-dynamic";

export default async function DashboardLoginPage() {
  if (getDashboardMode() !== "protected") {
    notFound();
  }
  if (await isDashboardSessionAuthenticated()) {
    redirect("/dashboard");
  }
  return <LoginForm />;
}
