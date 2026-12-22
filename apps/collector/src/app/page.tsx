// SPDX-License-Identifier: AGPL-3.0-only
import { notFound, redirect } from "next/navigation";
import { isDashboardEnabled } from "@/lib/dashboard-guard";

export const dynamic = "force-dynamic";

export default function HomePage(): never {
  if (!isDashboardEnabled()) {
    notFound();
  }
  redirect("/dashboard");
}
