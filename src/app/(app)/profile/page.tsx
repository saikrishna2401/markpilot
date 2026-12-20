"use client";

import { useEffect, useRef, useState } from "react";
import { Download, HardDrive, Trash2, Upload } from "lucide-react";
import { formatScore } from "@/lib/engine";
import { useStore } from "@/components/shared/store-provider";
import { useTheme } from "@/components/shared/theme-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function SettingsPage() {
  const { data, hydrated, updateSettings, importBackup, clearAllData } = useStore();
  const { theme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [studentName, setStudentName] = useState(data.settings.studentName);
  const [targetAverage, setTargetAverage] = useState(
    formatScore(data.settings.targetAverage).replace(/\.00$/, ""),
  );
  const [wholeMarksOnly, setWholeMarksOnly] = useState(data.settings.wholeMarksOnly);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    setStudentName(data.settings.studentName);
    setTargetAverage(formatScore(data.settings.targetAverage).replace(/\.00$/, ""));
    setWholeMarksOnly(data.settings.wholeMarksOnly);
  }, [hydrated, data.settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateSettings({
      studentName,
      targetAverage: Number(targetAverage),
      wholeMarksOnly,
    });
    setMessage({
      type: res.ok ? "ok" : "err",
      text: res.message ?? (res.ok ? "Saved." : "Couldn’t save settings."),
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `markpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ type: "ok", text: "Backup JSON downloaded." });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackup(text);
    setMessage({ type: res.ok ? "ok" : "err", text: res.message ?? "Import finished." });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
          Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Personalize your planner and manage data stored in this browser.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-4 text-sm text-ink-muted">
        <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          All MarkPilot data stays in this browser’s{" "}
          <code className="font-mono text-xs text-ink">localStorage</code> and is{" "}
          <strong className="font-medium text-ink">not synced across devices</strong>. Export a
          JSON backup below if you want to move your marks to another browser or device.
        </p>
      </div>

      {message && (
        <div
          role="status"
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            message.type === "ok"
              ? "border-success/30 bg-success-tint text-success"
              : "border-danger/30 bg-danger-tint text-danger"
          }`}
        >
          {message.text}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Planner preferences</CardTitle>
          <CardDescription>Used for reports, dashboard targets, and defaults.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pref-name">Name shown on reports</Label>
              <Input
                id="pref-name"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                maxLength={100}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref-target-avg">Target average (out of 30)</Label>
              <Input
                id="pref-target-avg"
                inputMode="decimal"
                value={targetAverage}
                onChange={(e) => setTargetAverage(e.target.value)}
                className="max-w-36 tabular-nums"
                required
              />
            </div>

            <div className="flex items-start justify-between gap-4 pt-1">
              <div>
                <Label htmlFor="pref-whole" className="cursor-pointer">
                  Default to whole marks only
                </Label>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Applies to new calculator sessions.
                </p>
              </div>
              <Switch
                id="pref-whole"
                checked={wholeMarksOnly}
                onCheckedChange={setWholeMarksOnly}
                ariaLabel="Default to whole marks only"
              />
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <div>
                <p className="text-sm font-medium text-ink">Theme</p>
                <p className="text-xs text-ink-muted capitalize">Current: {theme}</p>
              </div>
              <ThemeToggle />
            </div>

            <div className="pt-2">
              <Button type="submit">Save preferences</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Local backup &amp; restore</CardTitle>
          <CardDescription>
            Export or import your subjects, marks, history, and settings as JSON.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={handleExportJson}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import JSON backup
          </Button>
        </CardContent>
      </Card>

      <Card className="border-danger/30">
        <CardHeader>
          <CardTitle className="text-danger">Clear browser data</CardTitle>
          <CardDescription>
            Permanently deletes all subjects, marks, history, snapshots, and settings from this
            browser.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="danger-outline" onClick={() => setConfirmClear(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear all local data
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear all MarkPilot data?"
        description="This will remove all subjects, marks, saved calculations, and preferences from this browser. Export a backup first if you want to keep a copy."
        confirmLabel="Clear everything"
        onConfirm={() => {
          clearAllData();
          setConfirmClear(false);
          setMessage({ type: "ok", text: "All local data has been cleared." });
        }}
      />
    </div>
  );
}
