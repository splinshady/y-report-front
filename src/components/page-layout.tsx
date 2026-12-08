import type { ReactNode } from "react";
import { ScrollArea } from "./ui/scroll-area";

export const pageGutterClassName = "page-gutter";

export function PageLayout({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <div
      className={`mx-auto flex min-h-0 w-full max-w-screen-xl flex-1 flex-col overflow-hidden py-4 ${pageGutterClassName} ${scroll ? "" : "overscroll-none"}`}
    >
      {scroll ? (
        <ScrollArea className="min-h-0 w-full flex-1 overflow-hidden" viewportClassName="flex min-h-0 flex-col">
          {children}
        </ScrollArea>
      ) : (
        children
      )}
    </div>
  );
}
