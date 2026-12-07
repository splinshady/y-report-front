import type { ReactNode } from "react";

export const pageGutterClassName = "page-gutter";

export function PageLayout({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <div
      className={`mx-auto flex min-h-0 w-full max-w-screen-xl flex-1 flex-col py-12 ${pageGutterClassName} ${scroll ? "overflow-y-auto" : "overflow-hidden overscroll-none"}`}
    >
      {children}
    </div>
  );
}
