import type { ReactNode } from "react";
import { ScrollArea } from "./ui/scroll-area";

export const pageGutterClassName = "page-gutter";

const pageColumnClassName = `mx-auto flex w-full min-w-0 max-w-screen-xl flex-col ${pageGutterClassName}`;

export function PageLayout({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  if (!scroll) {
    return <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden overscroll-none">{children}</div>;
  }

  return (
    <ScrollArea className="min-h-0 w-full flex-1 overflow-hidden" viewportClassName="flex min-h-0 flex-col">
      <div className={`${pageColumnClassName} py-4`}>{children}</div>
    </ScrollArea>
  );
}
