import type { ReactNode } from "react";

export const pageGutterClassName = "page-gutter";

export function PageLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`mx-auto flex min-h-0 w-full max-w-screen-xl flex-1 flex-col overflow-y-auto py-12 ${pageGutterClassName}`}
    >
      {children}
    </div>
  );
}
