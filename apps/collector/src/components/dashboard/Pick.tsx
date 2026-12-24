// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface PickOption {
  value: string;
  label: string;
}

interface PickProps {
  /** Read out before the current choice. */
  label: string;
  value: string;
  options: PickOption[];
  onPick: (value: string) => void;
  className?: string;
}

/** A drop-down drawn like the rest of the panel, with the keys of a native one. */
export function Pick({ label, value, options, onPick, className = "" }: PickProps) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[at]?.scrollIntoView({ block: "nearest" });
  }, [open, at]);

  const show = (index = chosen) => {
    setAt(index);
    setOpen(true);
  };
  const pick = (index: number) => {
    setOpen(false);
    const next = options[index];
    if (next && next.value !== value) onPick(next.value);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || (e.altKey && e.key.length === 1)) return;
    const last = options.length - 1;
    const steps: Record<string, number> = {
      ArrowDown: Math.min(last, at + 1),
      ArrowUp: Math.max(0, at - 1),
      Home: 0,
      End: last,
    };
    if (e.key in steps) {
      e.preventDefault();
      if (open) setAt(steps[e.key]!);
      else show();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key === "Enter" || (e.key === " " && !typed.current.text)) {
      e.preventDefault();
      if (open) pick(at);
      else show();
    } else if (e.key.length === 1) {
      e.preventDefault();
      const now = Date.now();
      const text = (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: now };
      window.setTimeout(() => {
        if (typed.current.at === now) typed.current.text = "";
      }, 700);
      const found = options.findIndex((o) => o.label.toLowerCase().startsWith(text));
      if (found >= 0) show(found);
    }
  };

  return (
    <div className={`pick ${className}`} ref={box}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}list`}
        aria-activedescendant={open ? `${id}${at}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={(e) => {
          if (!box.current?.contains(e.relatedTarget)) setOpen(false);
        }}
      >
        <span>{options[chosen]?.label}</span>
        <svg viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1 1.5 6 6.5 11 1.5" />
        </svg>
      </button>
      <ul id={`${id}list`} ref={list} role="listbox" aria-label={label} hidden={!open}>
        {options.map((option, i) => (
          <li
            key={option.value}
            id={`${id}${i}`}
            role="option"
            aria-selected={i === chosen}
            data-at={i === at || undefined}
            onPointerMove={() => i !== at && setAt(i)}
            // Keeps the focus on the button, so the keys go on working
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => pick(i)}
          >
            {option.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
