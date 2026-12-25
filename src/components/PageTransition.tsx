"use client";

import { usePathname } from "next/navigation";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="tc-page-enter flex-1 flex flex-col justify-center w-full">
      {children}
    </div>
  );
}
