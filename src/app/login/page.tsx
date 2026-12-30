import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth/session";
import { isGithubOAuthConfigured, isGoogleOAuthConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

function safeNext(raw: string | string[] | undefined): string {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val || !val.startsWith("/") || val.startsWith("//") || val.startsWith("/\\")) return "/";
  return val;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ next?: string | string[] }>;
}) {
  const [user, githubOAuthEnabled, googleOAuthEnabled, params] = await Promise.all([
    getCurrentUser().catch(() => null),
    isGithubOAuthConfigured(),
    isGoogleOAuthConfigured(),
    searchParams ? searchParams : Promise.resolve({} as { next?: string | string[] }),
  ]);

  if (user) {
    redirect(safeNext(params.next));
  }

  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-[var(--sub)]">loading...</div>}>
      <LoginForm
        githubOAuthEnabled={githubOAuthEnabled}
        googleOAuthEnabled={googleOAuthEnabled}
      />
    </Suspense>
  );
}
