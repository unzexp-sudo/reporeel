import { brand } from "@/config/brand";

export const metadata = { title: "Privacy Policy", robots: { index: false, follow: false } };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-semibold text-ink">Privacy Policy</h1>
      <div className="space-y-4 text-sm leading-relaxed text-muted">
        <p>
          This placeholder policy will be completed before public launch, including consent handling
          for the first-party analytics cookie.
        </p>
        <p>
          {brand.name} stores only the data needed to run the service: your sign-in account
          (Google or GitHub), your saved tools, lists and votes. We do not sell personal data and do
          not read your repositories.
        </p>
        <p>
          You can download your data or delete your account at any time from Settings.
        </p>
      </div>
    </div>
  );
}
