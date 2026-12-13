"use client";
import { useState } from "react";
import { Button } from "../primitives";
import { Card, Notice, Loading } from "./admin-ui";
import { sendJson, useJson } from "../use-json";

interface Data {
  announcement: { text: string; enabled: boolean };
}

/** Things an admin can change on the live site without a deploy. For now: a message at the top of every page. */
export function SiteTab() {
  const { data, error, loading } = useJson<Data>("/api/admin/settings");
  if (error) return <Notice tone="error">Could not load settings ({error}).</Notice>;
  if (loading || !data) return <Loading />;
  return <Announcement initial={data.announcement} />;
}

function Announcement({ initial }: { initial: { text: string; enabled: boolean } }) {
  const [text, setText] = useState(initial.text);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    const sent = await sendJson("/api/admin/settings", "PUT", { text, enabled });
    const err = sent.ok ? null : sent.error;
    setSaving(false);
    setMsg(
      err
        ? err === "invalid_body"
          ? "Write a message before switching it on."
          : `Did not work (${err}).`
        : enabled
          ? "Saved. It shows within a minute."
          : "Saved. The message is off.",
    );
  };

  return (
    <Card title="Announcement banner">
      <p className="text-ink-muted text-sm">
        A short message shown at the top of every page, for example about planned downtime or a new
        feature. Visitors can close it.
      </p>
      <label className="flex flex-col gap-1.5 text-sm">
        Message
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={280}
          rows={3}
          className="border-border bg-surface-1 rounded-lg border px-3 py-2 text-sm outline-none focus-visible:border-white/40"
        />
        <span className="text-ink-muted text-xs">{text.length} of 280</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="size-4"
        />
        Show it on the site
      </label>
      {text.trim() ? (
        <div className="border-border text-ink-muted rounded-lg border border-dashed px-3 py-2 text-center text-sm">
          Preview: <span className="text-foreground">{text}</span>
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <Button size="sm" variant="solid" onClick={save} disabled={saving}>
          {saving ? "Saving" : "Save"}
        </Button>
        {msg ? <Notice>{msg}</Notice> : null}
      </div>
    </Card>
  );
}
