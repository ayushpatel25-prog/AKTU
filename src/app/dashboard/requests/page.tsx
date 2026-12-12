"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CreditCard, QrCode, Sparkles, Upload } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers/app-providers";
import { formatDateTime } from "@/lib/utils";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface AccessStatusData {
  basicAccess: boolean;
  basicAccessExpiresAt: string | null;
  aiPremium: boolean;
  basicAccessPrice: number;
  premiumAiEnabled: boolean;
  accessRequests: {
    id: string;
    transactionReference: string;
    status: string;
    adminNote: string | null;
    createdAt: string;
  }[];
  premiumRequests: {
    id: string;
    status: string;
    adminNote: string | null;
    createdAt: string;
  }[];
}

interface PublicConfig {
  basicAccessPrice: number;
  upiId: string;
  upiName: string;
  upiInstructions: string;
  razorpayEnabled: boolean;
}

export default function StudentRequestsPage() {
  const { toast } = useApp();
  const [statusData, setStatusData] = useState<AccessStatusData | null>(null);
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [submittingUpi, setSubmittingUpi] = useState(false);
  const [payingRazorpay, setPayingRazorpay] = useState(false);
  const [submittingPremium, setSubmittingPremium] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        fetch("/api/student/access-status"),
        fetch("/api/public/config"),
      ]);
      const sJson = await sRes.json();
      const cJson = await cRes.json();
      if (sJson?.success) setStatusData(sJson.data);
      if (cJson?.success) setConfig(cJson.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function loadRazorpayScript(): Promise<boolean> {
    if (window.Razorpay) return true;
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handleRazorpayCheckout() {
    setPayingRazorpay(true);
    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "AKTU Student" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Razorpay unavailable",
          description: json?.error?.message || "Use UPI screenshot upload below.",
          variant: "error",
        });
        return;
      }
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) return;

      const rzp = new window.Razorpay({
        key: json.data.keyId,
        amount: json.data.amount,
        currency: json.data.currency,
        name: "AKTU Study Hub",
        description: "Basic Study Material Access",
        order_id: json.data.orderId,
        theme: { color: "#1e40af" },
        handler: async (response: Record<string, string>) => {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          if (verifyRes.ok) {
            toast({ title: "Access unlocked!", variant: "success" });
            loadData();
          } else {
            toast({ title: "Verification failed", variant: "error" });
          }
        },
      });
      rzp.open();
    } finally {
      setPayingRazorpay(false);
    }
  }

  async function handleManualUpiSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast({ title: "Please enter your name.", variant: "error" });
      return;
    }
    if (!screenshot) {
      toast({ title: "Please upload your payment screenshot.", variant: "error" });
      return;
    }
    setSubmittingUpi(true);
    try {
      const fd = new FormData();
      fd.append("name", name.trim());
      fd.append("screenshot", screenshot);

      const res = await fetch("/api/access-requests", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Submission failed",
          description: json?.error?.message || "Please try again.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Payment screenshot submitted!",
        description: "Admin will verify and unlock your access shortly.",
        variant: "success",
      });
      setScreenshot(null);
      loadData();
    } finally {
      setSubmittingUpi(false);
    }
  }

  async function handlePremiumRequest() {
    setSubmittingPremium(true);
    try {
      const res = await fetch("/api/ai/premium-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Notice", description: json?.error?.message, variant: "error" });
        return;
      }
      toast({ title: "Premium AI request submitted!", variant: "success" });
      loadData();
    } finally {
      setSubmittingPremium(false);
    }
  }

  if (loading || !statusData) {
    return <Skeleton className="h-72 w-full rounded-2xl" />;
  }

  const price = config?.basicAccessPrice ?? statusData.basicAccessPrice ?? 20;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Unlock Study Materials — ₹{price}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          No account login needed. Pay ₹{price} via UPI, enter your name, and upload your payment
          screenshot.
        </p>
      </div>

      {/* Simple Name + Payment Screenshot Unlock Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-blue-700" />
              UPI Payment Access
            </CardTitle>
            <CardDescription>Unlocks all Notes, PYQs &amp; Short Notes</CardDescription>
          </div>
          <Badge variant={statusData.basicAccess ? "success" : "warning"}>
            {statusData.basicAccess ? "Unlocked" : "Locked"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-5">
          {statusData.basicAccess ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 p-4 flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                Full study material access is active on this browser!
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm space-y-1">
                <p>
                  <span className="text-slate-500">Amount:</span> <strong>₹{price}</strong>
                </p>
                <p>
                  <span className="text-slate-500">UPI ID:</span>{" "}
                  <code className="text-blue-700 dark:text-blue-400 font-bold">
                    {config?.upiId || "aktustudyhub@upi"}
                  </code>
                </p>
                <p>
                  <span className="text-slate-500">Payee Name:</span>{" "}
                  {config?.upiName || "AKTU Study Hub"}
                </p>
              </div>

              <form onSubmit={handleManualUpiSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="student-name">Your Name *</Label>
                  <Input
                    id="student-name"
                    required
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="payment-ss">Payment Screenshot *</Label>
                  <Input
                    id="payment-ss"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    required
                    onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={submittingUpi}>
                    <Upload className="h-4 w-4" />
                    {submittingUpi ? "Submitting..." : "Submit Name & Screenshot"}
                  </Button>
                  {config?.razorpayEnabled && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleRazorpayCheckout}
                      disabled={payingRazorpay}
                    >
                      <CreditCard className="h-4 w-4" />
                      {payingRazorpay ? "Opening..." : `Pay ₹${price} via Razorpay`}
                    </Button>
                  )}
                </div>
              </form>
            </>
          )}
        </CardContent>
      </Card>

      {/* Premium AI Quick Request */}
      {statusData.premiumAiEnabled && !statusData.aiPremium && (
        <Card>
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Need More AI Summaries?
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Request Premium AI Access once you finish your 4 free summaries.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={handlePremiumRequest}
              disabled={submittingPremium}
            >
              {submittingPremium ? "Requesting..." : "Request Premium AI"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Request Status */}
      {statusData.accessRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your Access Request Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {statusData.accessRequests.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Submitted {formatDateTime(r.createdAt)}
                  </p>
                  {r.adminNote && <p className="text-slate-500 mt-0.5">{r.adminNote}</p>}
                </div>
                <Badge
                  variant={
                    r.status === "APPROVED"
                      ? "success"
                      : r.status === "REJECTED"
                      ? "danger"
                      : "warning"
                  }
                >
                  {r.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
