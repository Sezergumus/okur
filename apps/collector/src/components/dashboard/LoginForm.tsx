// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { LampGround } from "./LampGround";
import { Sky } from "./Sky";
import { ThemeButton } from "./ThemeButton";

export function LoginForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fail = (message: string) => {
    setError(message);
    setSubmitting(false);
    input.current?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!password) {
      fail("Type the password first.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        fail(
          res.status === 401
            ? "That is not the password. Check OKUR_DASHBOARD_PASSWORD on your server."
            : (data.message ?? "Signing in did not work. Try again in a moment.")
        );
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      fail("Okur could not be reached. Check your connection and try again.");
    }
  };

  return (
    <main id="login">
      <Sky page="login" tall />
      <div className="login">
        <p className="wordmark">Okur</p>
        <h1 className="title">Sign in</h1>
        <form noValidate onSubmit={submit}>
          <label htmlFor="pw">Password</label>
          <div className="pw">
            <input
              id="pw"
              ref={input}
              type={visible ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoFocus
              aria-invalid={error ? true : undefined}
              aria-describedby="pwHelp"
            />
            <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
              {visible ? "Hide" : "Show"}
            </button>
          </div>
          <p id="pwHelp" className={error ? "help err" : "help"} role={error ? "alert" : undefined}>
            {error ?? (
              <>
                The one set as <code>OKUR_DASHBOARD_PASSWORD</code> on your server.
              </>
            )}
          </p>
          <button className="btn" disabled={submitting}>
            {submitting ? "Signing in" : "Sign in"}
          </button>
        </form>
      </div>
      <ThemeButton className="quiet corner" />
      <LampGround lamp="on" under=".login" />
    </main>
  );
}
