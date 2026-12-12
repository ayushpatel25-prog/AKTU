import Link from "next/link";
import { HelpCircle, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";

export default function StudentSupportPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <HelpCircle className="h-6 w-6 text-blue-700" />
          Student Help &amp; Support
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Quick answers for AKTU Study Hub payments, study materials, and AI Summarizer usage.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Payment &amp; Access Support
            </CardTitle>
            <CardDescription>How verification works</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-300 space-y-2">
            <p>
              • <strong>Razorpay payments</strong> unlock Basic Access immediately after signature
              confirmation.
            </p>
            <p>
              • <strong>Manual UPI submissions</strong> require your 12-digit UTR/Transaction ID and
              payment screenshot. Admin verification activates access shortly after review.
            </p>
            <p>
              • If an admin marks your request as <strong>Resubmit Required</strong>, check the
              admin note under{" "}
              <Link href="/dashboard/requests" className="text-blue-700 underline">
                My Requests
              </Link>{" "}
              and upload a clearer screenshot.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              AI Summarizer &amp; Quota Help
            </CardTitle>
            <CardDescription>Understanding free and premium tiers</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-300 space-y-2">
            <p>
              • Every student starts with <strong>4 free successful AI summaries</strong>.
            </p>
            <p>
              • If a request fails due to an API timeout or server error, your free attempt is{" "}
              <strong>not</strong> deducted.
            </p>
            <p>
              • Need more summaries during semester exams? Submit a request from{" "}
              <Link href="/dashboard/requests" className="text-indigo-600 underline">
                My Requests
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-700">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Need direct assistance?
              </h3>
              <p className="text-xs text-slate-500">
                Include your registered email and AKTU roll number when contacting support.
              </p>
            </div>
          </div>
          <a
            href="mailto:support@aktustudyhub.in"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            support@aktustudyhub.in
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
