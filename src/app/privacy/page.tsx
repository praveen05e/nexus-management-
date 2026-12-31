import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-zinc-50 py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-zinc-950">
            Privacy Policy &mdash; NEXUS Management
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
            <CardTitle>Data &amp; Google Account Privacy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-zinc-700 leading-relaxed">
            <p>
              <strong>NEXUS ID &amp; Team Management System</strong> respects
              your privacy and accesses only the minimum Google permissions
              required to operate your personal team spreadsheet.
            </p>
            <p>
              <strong>1. Google OAuth Scopes Used:</strong> We request{" "}
              <code className="text-zinc-900">drive.file</code> and{" "}
              <code className="text-zinc-900">userinfo.email</code> only. This
              allows the application to create and update your dedicated{" "}
              <em>NEXUS MANAGEMENT</em> Google Spreadsheet in your own Google
              Drive without accessing any other files in your Drive.
            </p>
            <p>
              <strong>2. Data Ownership:</strong> Every Leader&apos;s
              spreadsheet belongs exclusively to that Leader&apos;s Google
              account. Deleting a website account does not delete your Google
              Drive files.
            </p>
            <p>
              <strong>3. Security:</strong> Google OAuth refresh tokens are
              encrypted at rest using AES-256-GCM and are never exposed to the
              browser or third parties.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
