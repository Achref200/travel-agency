"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { siteConfig } from "@/config/site";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      let res: Response;
      try {
        res = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        throw new Error("We could not reach the server. Check your connection and try again.");
      }
      if (res.status === 429) throw new Error("Too many attempts. Wait a few minutes, then try again.");
      if (!res.ok) throw new Error("That email and password do not match an active back-office account.");
      // Return to where sign-in was required (e.g. a scanned voucher), but
      // only within the back office — never to another site.
      const next = new URLSearchParams(window.location.search).get("next") ?? "";
      router.replace(/^\/admin(\/|$|\?)/.test(next) ? next : "/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-ink text-canvas">
            <Lock className="size-5" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold">{siteConfig.name} Admin</h1>
          <p className="mt-1 text-sm text-muted">Sign in to manage content</p>
        </div>

        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-line bg-surface p-6"
        >
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-faint">
              Email
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              className="input"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-faint">
              Password
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="input"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-sm border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !/^\S+@\S+\.\S+$/.test(email) || password.length === 0}
            aria-busy={loading}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand text-base font-medium text-white transition-colors hover:bg-brand-hover disabled:pointer-events-none disabled:opacity-40"
          >
            {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {loading ? "Signing in" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
