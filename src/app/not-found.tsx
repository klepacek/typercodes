import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-md mx-auto py-20 text-center flex flex-col items-center gap-4">
      <div className="text-5xl font-medium text-[var(--main)] leading-none">404</div>
      <h1 className="text-lg text-[var(--text)]">page not found</h1>
      <p className="text-xs text-[var(--sub)] leading-relaxed">
        That route does not exist. Head back to the typing canvas to start a run.
      </p>
      <Link href="/" className="tc-btn-subtle text-xs mt-1">
        back to test
      </Link>
    </div>
  );
}
