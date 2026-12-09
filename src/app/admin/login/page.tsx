"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthFrame } from "@/components/app/AuthFrame";
import { PasswordInput } from "@/components/app/PasswordInput";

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
    <AuthFrame
      space="Back office"
      headline="Every reservation, voucher and dinar, decided in one place."
      text="Approve partner requests, verify vouchers on arrival and keep each partner balance exact. For the Marwen Travel team."
      footer={<span>Sign-ins are recorded in the audit log</span>}
    >
      <h1 className="text-2xl font-semibold tracking-tight">Sign in to the back office</h1>
      <p className="mt-2 text-sm text-muted">Use your Marwen Travel team account.</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-ink">Email</span>
          <input name="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus className="input" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-ink">Password</span>
          <PasswordInput name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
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
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand text-base font-medium text-white transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
        >
          {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {loading ? "Signing in" : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        A travel agency partner?{" "}
        <Link href="/partner/login" className="font-medium text-ink underline-offset-4 hover:underline">
          Sign in to the partner space
        </Link>
      </p>
    </AuthFrame>
  );
}
