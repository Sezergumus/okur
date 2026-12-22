// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronsUpDown } from "lucide-react";
import type { DashboardSite } from "@/db/dashboard";

interface SiteSelectProps {
  sites: DashboardSite[];
  value: string;
  onChange: (siteId: string) => void;
}

function SiteTile({ site }: { site: DashboardSite }) {
  return (
    <span className="okur-site-tile" aria-hidden="true">
      {(site.name || site.id).charAt(0).toUpperCase()}
    </span>
  );
}

export function SiteSelect({ sites, value, onChange }: SiteSelectProps) {
  const active = sites.find((s) => s.id === value) ?? sites[0];
  if (!active) return null;

  return (
    <Select.Root value={active.id} onValueChange={onChange}>
      <Select.Trigger className="okur-site-trigger" aria-label="Site">
        <SiteTile site={active} />
        <span className="okur-site-text">
          <span className="okur-site-name">{active.domains[0] ?? active.id}</span>
          <span className="okur-site-sub">{active.id}</span>
        </span>
        <Select.Icon className="okur-site-chevron">
          <ChevronsUpDown size={14} aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Content className="okur-menu" position="popper" sideOffset={6} align="start">
          <Select.Viewport>
            <div className="okur-menu-label">Sites</div>
            {sites.map((site) => (
              <Select.Item key={site.id} value={site.id} className="okur-menu-item">
                <SiteTile site={site} />
                <Select.ItemText>
                  <span className="okur-site-name">{site.domains[0] ?? site.id}</span>
                </Select.ItemText>
                <Select.ItemIndicator className="okur-menu-check">
                  <Check size={14} aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
