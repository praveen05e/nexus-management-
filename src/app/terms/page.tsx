import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function TermsOfServicePage() {
  return (
    <main className="min-h-screen bg-zinc-50 py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-zinc-950">
            Terms of Service &mdash; NEXUS Management
          </h1>
          <Link
            href="/"
            className="text-xs font-medium text-zinc-600 hover:text-zinc-950 underline"
          >
            Back to Login
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Usage Terms</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-zinc-700 leading-relaxed">
            <p>
              By signing in to{" "}
              <strong>NEXUS ID &amp; Team Management System</strong>, you agree
              to use this portal solely for authorized team and staking record
              management.
            </p>
            <p>
              <strong>1. Account Responsibility:</strong> Leaders and
              Administrators are responsible for keeping their login
              credentials and 4-digit PINs confidential.
            </p>
            <p>
              <strong>2. Google Drive Integration:</strong> Connecting your
              Google account authorizes the application to create and append
              rows to your assigned NEXUS Management Google Spreadsheet. You
              may revoke access at any time from your Google Account security
              settings.
            </p>
            <p>
              <strong>3. Record Integrity:</strong> Plan calculations and
              versions are applied at the time of submission and are not
              retroactively modified when plan rates change.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
