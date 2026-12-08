import { useEffect, useState } from "react";
import { ScrollArea } from "../../components/ui/scroll-area";
import { type ShiftReport } from "./api";
import { contributionWeeks, type ShiftHeat } from "./contribution-grid";
import { shiftReportMessages } from "./messages";

const heatClass: Record<ShiftHeat, string> = {
  empty: "bg-heat-empty",
  pale: "bg-heat-pale",
  soft: "bg-heat-soft",
  mid: "bg-heat-mid",
  vivid: "bg-heat-vivid",
  gold: "bg-heat-gold",
};

function cellTitle(date: Date, total: number | null): string {
  if (total == null) {
    return shiftReportMessages.dateLabel(date);
  }
  return shiftReportMessages.dayTotalAria(date, total);
}

export function ContributionMosaic({ reports, today }: { reports: readonly ShiftReport[]; today: Date }) {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const weeks = contributionWeeks(reports, today);

  useEffect(() => {
    if (!scroller) {
      return;
    }
    scroller.scrollLeft = scroller.scrollWidth;
  }, [scroller, reports, today]);

  return (
    <figure className="min-w-0 shrink-0" aria-label={shiftReportMessages.heatmap}>
      <div className="flex min-w-0 items-start gap-2">
        <div className="flex shrink-0 flex-col gap-[3px] pt-4">
          {shiftReportMessages.weekday.map((label, index) => (
            <span
              key={label}
              className="flex h-[11px] items-center font-sans text-[0.6rem] leading-none text-muted-foreground"
            >
              {index % 2 === 0 ? label : null}
            </span>
          ))}
        </div>
        <ScrollArea
          data-heat-scroll=""
          orientation="horizontal"
          viewportRef={setScroller}
          className="min-w-0 flex-1"
          viewportClassName="touch-pan-x overscroll-x-contain"
        >
          <div className="w-max">
            <div className="flex h-4 gap-[3px]">
              {weeks.map((week) => {
                const firstOfMonth = week.find((cell) => cell.date.getDate() === 1);
                return (
                  <div key={week[0]?.dateKey} className="relative w-[11px]">
                    {firstOfMonth ? (
                      <span className="absolute left-0 top-0 font-sans text-[0.6rem] leading-none whitespace-nowrap text-muted-foreground">
                        {shiftReportMessages.dateMonthShort(firstOfMonth.date)}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="flex gap-[3px]">
              {weeks.map((week) => (
                <div key={week[0]?.dateKey} className="flex flex-col gap-[3px]">
                  {week.map((cell) => (
                    <span
                      key={cell.dateKey}
                      data-date={cell.dateKey}
                      data-heat={cell.heat}
                      title={cellTitle(cell.date, cell.total)}
                      className={`size-[11px] rounded-[2px] ${heatClass[cell.heat]}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </ScrollArea>
      </div>
    </figure>
  );
}
