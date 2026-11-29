"use client";

import { useState, useSyncExternalStore } from "react";
import { BellRing, Mail } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "./Switch";

type AlertState = NotificationPermission | "unsupported";
const noSubscribe = () => () => {};
const alertState = (): AlertState => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");

/**
 * Where notifications reach you: email copies (saved on the account) and
 * desktop alerts (allowed per browser). Lives on the Notifications screen,
 * and on the partner Profile, rather than in the account menu.
 */
export function NotificationSettings({ email, emailNotifications }: { email: string; emailNotifications: boolean }) {
  const [mail, setMail] = useState(emailNotifications);
  const [saving, setSaving] = useState(false);
  // The server cannot know the browser permission: it renders "unsupported"
  // (no row), the browser its real state — no hydration mismatch.
  const browserAlerts = useSyncExternalStore(noSubscribe, alertState, () => "unsupported" as AlertState);
  const [asked, setAsked] = useState<AlertState | null>(null);
  const alerts = asked ?? browserAlerts;

  const toggleMail = async (next: boolean) => {
    setMail(next);
    setSaving(true);
    const res = await fetch("/api/me/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailNotifications: next }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setMail(!next);
      toast.error("Your choice could not be saved. Check the connection and try again.");
      return;
    }
    toast.success(next ? `Notifications will also be emailed to ${email}` : "Notifications stay in the panel only");
  };

  const enableAlerts = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setAsked(result);
    if (result === "granted") toast.success("Desktop alerts are on for this browser");
  };

  return (
    <section aria-labelledby="notif-settings" className="mb-6 overflow-hidden rounded-md border border-line bg-surface">
      <h2 id="notif-settings" className="border-b border-line-soft px-4 py-3.5 text-base font-semibold text-ink md:px-6">
        Where notifications reach you
      </h2>
      <ul className="divide-y divide-line-soft">
        <li className="flex items-center gap-4 px-4 py-4 md:px-6">
          <Mail className="size-5 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">Email copies</p>
            <p className="text-sm text-muted">
              Also send each notification to <span className="break-all font-medium text-ink">{email}</span>
            </p>
          </div>
          <Switch checked={mail} onChange={toggleMail} label="Email copies of notifications" disabled={saving} />
        </li>
        {alerts !== "unsupported" && (
          <li className="flex items-center gap-4 px-4 py-4 md:px-6">
            <BellRing className="size-5 shrink-0 text-muted" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">Desktop alerts</p>
              <p className="text-sm text-muted">
                {alerts === "granted"
                  ? "On for this browser while the panel is open in a tab."
                  : alerts === "denied"
                    ? "Blocked for this site. Allow notifications in the browser's site settings."
                    : "Get a system alert when something new arrives, even in another tab."}
              </p>
            </div>
            {alerts === "default" && (
              <button type="button" onClick={enableAlerts} className="h-10 shrink-0 rounded-full border border-line px-4 text-sm font-medium text-ink transition-colors active:bg-soft">
                Turn on
              </button>
            )}
          </li>
        )}
      </ul>
    </section>
  );
}
