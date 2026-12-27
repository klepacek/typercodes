"use client";

import { usePathname } from "next/navigation";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Keep TypingTest mounted when finishing a test updates the URL from "/" to "/r/<id>"
  const transitionKey = pathname.startsWith("/r/") ? "/" : pathname;
  return (
    <div key={transitionKey} className="tc-page-enter flex-1 flex flex-col justify-center w-full">
      {children}
    </div>
  );
}
