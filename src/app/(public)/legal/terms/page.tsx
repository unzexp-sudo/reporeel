import { brand } from "@/config/brand";

export const metadata = { title: "Terms of Service", robots: { index: false, follow: false } };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-semibold text-ink">Terms of Service</h1>
      <div className="space-y-4 text-sm leading-relaxed text-muted">
        <p>
          These placeholder terms will be completed before public launch. By using {brand.name} you
          agree to use the service lawfully and respect the rights of repository authors and other
          users.
        </p>
        <p>
          User-generated content — including usernames, bios, list titles and descriptions — must
          not be unlawful, abusive, or infringe third-party rights. We may remove content or suspend
          accounts that violate these terms.
        </p>
        <p>{brand.notAffiliated}</p>
      </div>
    </div>
  );
}
