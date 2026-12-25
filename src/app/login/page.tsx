import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";
import { isGithubOAuthConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const githubOAuthEnabled = await isGithubOAuthConfigured();

  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-[var(--sub)]">loading...</div>}>
      <LoginForm githubOAuthEnabled={githubOAuthEnabled} />
    </Suspense>
  );
}
