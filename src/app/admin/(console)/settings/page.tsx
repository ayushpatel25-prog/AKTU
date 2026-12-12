"use client";

import React, { useEffect, useState } from "react";
import { Save, Settings } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";

export default function AdminSettingsPage() {
  const { toast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.data.settings) {
          const s = json.data.settings;
          const strMap: Record<string, string> = {};
          for (const [k, v] of Object.entries(s)) {
            strMap[k] = String(v);
          }
          setForm(strMap);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Save failed", description: json?.error?.message, variant: "error" });
        return;
      }
      toast({ title: "Application settings saved to PostgreSQL", variant: "success" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Skeleton className="h-96 w-full rounded-2xl" />;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Settings className="h-6 w-6 text-indigo-600" />
            Application Settings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure business rules dynamically from PostgreSQL. API secrets stay strictly in server env vars.
          </p>
        </div>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Access &amp; Payment Configuration</CardTitle>
            <CardDescription>Pricing, duration, and Manual UPI payment details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Basic Access Price (INR)</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.basic_access_price || "20"}
                  onChange={(e) => setForm({ ...form, basic_access_price: e.target.value })}
                />
              </div>
              <div>
                <Label>Duration Days (0 = Lifetime)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.basic_access_duration_days || "0"}
                  onChange={(e) => setForm({ ...form, basic_access_duration_days: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>UPI ID</Label>
                <Input
                  value={form.upi_id || ""}
                  onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
                />
              </div>
              <div>
                <Label>UPI Payee Name</Label>
                <Input
                  value={form.upi_name || ""}
                  onChange={(e) => setForm({ ...form, upi_name: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Manual UPI Instructions</Label>
              <Textarea
                rows={2}
                value={form.upi_instructions || ""}
                onChange={(e) => setForm({ ...form, upi_instructions: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Gemini AI Configuration</CardTitle>
            <CardDescription>Quotas, model selection, and Premium AI rules</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Free AI Summary Limit</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.free_ai_limit || "4"}
                  onChange={(e) => setForm({ ...form, free_ai_limit: e.target.value })}
                />
              </div>
              <div>
                <Label>Premium Daily Fair-Use Limit</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.ai_daily_limit || "40"}
                  onChange={(e) => setForm({ ...form, ai_daily_limit: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Max Input Characters</Label>
                <Input
                  type="number"
                  min={500}
                  value={form.max_input_chars || "18000"}
                  onChange={(e) => setForm({ ...form, max_input_chars: e.target.value })}
                />
              </div>
              <div>
                <Label>Gemini Model Name</Label>
                <Input
                  value={form.gemini_model || "gemini-2.5-flash"}
                  onChange={(e) => setForm({ ...form, gemini_model: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Premium AI Enabled</Label>
                <Select
                  value={form.premium_ai_enabled || "true"}
                  onChange={(e) => setForm({ ...form, premium_ai_enabled: e.target.value })}
                >
                  <option value="true">Enabled</option>
                  <option value="false">Disabled</option>
                </Select>
              </div>
              <div>
                <Label>Premium Approval Method</Label>
                <Select
                  value={form.premium_ai_approval_method || "MANUAL"}
                  onChange={(e) => setForm({ ...form, premium_ai_approval_method: e.target.value })}
                >
                  <option value="MANUAL">Manual Admin Approval</option>
                  <option value="PAYMENT">Payment Verification</option>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Uploads &amp; Platform Controls</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <Label>Allowed Upload MIME Types</Label>
              <Input
                value={form.allowed_file_types || ""}
                onChange={(e) => setForm({ ...form, allowed_file_types: e.target.value })}
              />
            </div>
            <div>
              <Label>Max Upload Size (MB)</Label>
              <Input
                type="number"
                min={1}
                value={form.max_upload_size_mb || "20"}
                onChange={(e) => setForm({ ...form, max_upload_size_mb: e.target.value })}
              />
            </div>
            <div>
              <Label>Maintenance Mode</Label>
              <Select
                value={form.maintenance_mode || "false"}
                onChange={(e) => setForm({ ...form, maintenance_mode: e.target.value })}
              >
                <option value="false">Off (Normal)</option>
                <option value="true">On (Maintenance)</option>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
