// SPDX-License-Identifier: AGPL-3.0-only
import { LampGround } from "./LampGround";
import { Sky } from "./Sky";

/** A page that has one thing to say, above the empty ground. */
export function Notice({
  page,
  title,
  children,
  actions,
  below,
}: {
  page: string;
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  below?: React.ReactNode;
}) {
  return (
    <main id="main">
      <Sky page={page} />
      <section className="lede tall">
        <div>
          <h1>{title}</h1>
          {children}
        </div>
        {actions && <div className="e-do">{actions}</div>}
      </section>
      {below && <div className="e-code">{below}</div>}
      <LampGround lamp="off" />
    </main>
  );
}
