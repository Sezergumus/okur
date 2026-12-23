// SPDX-License-Identifier: AGPL-3.0-only
"use client";

import { Eye, EyeOff, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MascotStamp } from "./MascotStamp";
import { ThemeToggle } from "./ThemeToggle";

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !password) return;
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
        setError(data.message ?? "Invalid password.");
        setSubmitting(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setSubmitting(false);
    }
  };

  return (
    <main className="okur-login-shell">
      <div className="okur-login-card">
        <div className="okur-login-top">
          <div className="okur-login-brand">
            <MascotStamp size={34} />
            <span className="okur-wordmark">
              <span className="okur-wordmark-mark">Okur</span>
            </span>
          </div>
          <ThemeToggle />
        </div>
        <h1 className="okur-login-title">Sign in to the reading ledger</h1>
        <p className="okur-field-help">
          Enter the password configured in <code className="okur-mono">OKUR_DASHBOARD_PASSWORD</code>.
        </p>

        {error && (
          <div className="okur-banner okur-banner-err" role="alert" style={{ marginTop: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="okur-login-form">
          <label className="okur-field">
            <span className="okur-field-label">Password</span>
            <span className="okur-password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                className="okur-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                autoFocus
                required
              />
              <button
                type="button"
                className="okur-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff size={15} aria-hidden="true" />
                ) : (
                  <Eye size={15} aria-hidden="true" />
                )}
              </button>
            </span>
          </label>
          <button
            type="submit"
            className="okur-btn okur-btn-primary"
            disabled={submitting || !password}
          >
            <Lock size={14} aria-hidden="true" />
            {submitting ? "Signing in…" : "Unlock dashboard"}
          </button>
        </form>
      </div>
    </main>
  );
}
