// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import * as Tabs from "@radix-ui/react-tabs";

export interface PanelTab {
  value: string;
  label: string;
  content: React.ReactNode;
}

/** Section with a ruled head; one tab renders a plain title, more render tabs. */
export function TabbedPanel({
  tabs,
  note,
  className,
}: {
  tabs: PanelTab[];
  note?: React.ReactNode;
  className?: string;
}) {
  const first = tabs[0];
  if (!first) return null;

  return (
    <Tabs.Root defaultValue={first.value} className={`okur-block ${className ?? ""}`}>
      <div className="okur-block-head">
        {tabs.length === 1 ? (
          <h2 className="okur-block-title">{first.label}</h2>
        ) : (
          <Tabs.List className="okur-tabs" aria-label="Views">
            {tabs.map((t) => (
              <Tabs.Trigger key={t.value} value={t.value} className="okur-tab">
                {t.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        )}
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
