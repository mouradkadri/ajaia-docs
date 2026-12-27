import Link from "next/link";

export default function DocNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-desk px-4 text-center">
      <h1 className="text-xl font-semibold text-ink">Document not found</h1>
      <p className="max-w-sm text-sm text-ink-soft">It may have been deleted, or it hasn&apos;t been shared with you.</p>
      <Link href="/" className="rounded bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-strong">
        Back to documents
      </Link>
    </main>
  );
}
