// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import * as Tabs from "@radix-ui/react-tabs";

export interface PanelTab {
  value: string;
  label: string;
  content: React.ReactNode;
}

/** Section with a ruled head; one tab renders a plain section, more render tabs. */
export function TabbedPanel({
  tabs,
  note,
  className,
  ariaLabel,
}: {
  tabs: PanelTab[];
  note?: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  const first = tabs[0];
  if (!first) return null;

  if (tabs.length === 1) {
    return (
      <section className={`okur-block ${className ?? ""}`}>
        <div className="okur-block-head">
          <h2 className="okur-block-title">{first.label}</h2>
          {note && <span className="okur-block-note">{note}</span>}
        </div>
        <div className="okur-block-body">{first.content}</div>
      </section>
    );
  }

  const listLabel = ariaLabel ?? tabs.map((t) => t.label).join(", ");

  return (
    <Tabs.Root defaultValue={first.value} className={`okur-block ${className ?? ""}`}>
      <div className="okur-block-head">
        <Tabs.List className="okur-tabs" aria-label={listLabel}>
          {tabs.map((t) => (
            <Tabs.Trigger key={t.value} value={t.value} className="okur-tab">
              {t.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {note && <span className="okur-block-note">{note}</span>}
      </div>
      {tabs.map((t) => (
        <Tabs.Content key={t.value} value={t.value} className="okur-block-body">
          {t.content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
