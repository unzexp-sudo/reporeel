import Link from "next/link";

/**
 * Shown when a signed-in visitor is not an admin.
 *
 * The panel used to answer 404 here, which hid it from strangers but also hid
 * the reason from the owner — indistinguishable from a broken route. A signed-in
 * user now gets the exact account the server sees, so a mismatch is a one-line
 * fix instead of a support loop. Signed-out visitors still get 404.
 */
export function AdminNoAccess({ email }: { email: string }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center gap-5 px-6">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted">Admin</p>
        <h1 className="mt-1 text-2xl font-semibold text-ink">This account is not an admin</h1>
      </div>

      <p className="text-sm text-muted">
        You are signed in as:
      </p>
      <code className="block overflow-x-auto rounded-md border border-line bg-surface-2 px-3 py-2 text-sm text-ink">
        {email}
      </code>

      <p className="text-sm text-muted">
        Add that exact address to <code className="text-ink">ADMIN_BOOTSTRAP_OWNERS</code> on the
        web service, then reload this page. Comma-separate it with any other owners.
      </p>

      <p className="text-sm text-muted">
        Signed in with the wrong provider? Sign out and use the provider whose email is listed —
        GitHub accounts often carry a <code className="text-ink">users.noreply.github.com</code>{" "}
        address instead of your real one.
      </p>

      <Link href="/" className="text-sm text-accent underline">
        Back to the site
      </Link>
    </div>
  );
}
