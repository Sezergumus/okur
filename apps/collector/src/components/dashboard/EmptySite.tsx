// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LampGround } from "./LampGround";
import { CodeBlock, collectorBase, snippetText } from "./Snippet";

/** A site that has never had a visit: the script, a way to check for the first one, and an unlit lamp. */
export function EmptySite({
  site,
  collectorHost,
}: {
  site: { id: string; name: string; domain: string };
  collectorHost: string;
}) {
  const router = useRouter();
  const [looking, setLooking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);

  const look = async () => {
    setLooking(true);
    try {
      const res = await fetch("/api/dashboard/sites/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, mode: "check" }),
      });
      const data = (await res.json()) as { liveStatus?: { latestHit?: unknown } };
      if (data.liveStatus?.latestHit) router.refresh();
      else setAnswer(`Nothing yet. Open ${site.domain} in another tab and look again.`);
    } catch {
      setAnswer("Okur could not be reached. Try again in a moment.");
    } finally {
      setLooking(false);
    }
  };

  return (
    <>
      <section className="lede tall">
        <div>
          <h1>No visits yet.</h1>
          <p>
            Add this script to <b>{site.name}</b>. The first visit shows up here as soon as somebody opens a
            page.
          </p>
        </div>
        <div className="e-do">
          <button type="button" className="btn" disabled={looking} onClick={() => void look()}>
            {looking ? "Looking" : "Look for visits"}
          </button>
          <Link className="btn hollow" href={`/dashboard/sites?site=${encodeURIComponent(site.id)}`}>
            Open setup
          </Link>
          <p className="e-answer" role="status">
            {answer}
          </p>
        </div>
      </section>
      <div className="e-code">
        <CodeBlock
          goes="In the head of every page"
          text={snippetText("html", site.id, collectorBase(collectorHost))}
        />
      </div>
      <LampGround
        lamp="off"
        title="The lamp is still off"
        text="It lights with your first reader"
      />
    </>
  );
}
