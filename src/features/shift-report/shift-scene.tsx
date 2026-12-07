import { cn } from "../../lib/utils";

const stars = [
  [14, 18, 1.5],
  [26, 34, 1.1],
  [38, 14, 1.6],
  [48, 40, 1.2],
  [60, 22, 1.3],
  [70, 48, 1],
  [22, 56, 1.2],
  [54, 62, 1.1],
  [34, 28, 1],
  [66, 16, 1.4],
] as const;

export function ShiftScene({ shift }: { shift: "day" | "night" }) {
  const day = shift === "day";

  return (
    <span
      aria-hidden
      data-shift-scene={shift}
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 overflow-hidden transition-[filter] duration-150 group-hover:brightness-95 group-active:brightness-90 motion-reduce:transition-none",
        day ? "bg-shift-day-sky" : "bg-shift-night-sky",
      )}
    >
      {day ? (
        <>
          <svg
            viewBox="0 0 180 100"
            preserveAspectRatio="xMinYMax meet"
            className="absolute bottom-0 left-0 h-[72%] w-[68%]"
          >
            <path
              d="M0 100V70L46 26l40 40 36-26L180 100Z"
              className="fill-shift-day-mountain"
            />
            <path
              d="M0 100V84L32 50l40 36 34-24L156 100Z"
              className="fill-shift-day-mountain-front"
            />
          </svg>
          <svg
            viewBox="0 0 140 100"
            preserveAspectRatio="xMaxYMin meet"
            className="absolute top-0 right-0 h-full w-[70%]"
          >
            <ellipse cx="92" cy="58" rx="32" ry="12" className="fill-shift-day-cloud" />
            <ellipse cx="122" cy="50" rx="26" ry="11" className="fill-shift-day-cloud" />
            <ellipse cx="68" cy="64" rx="20" ry="8" className="fill-shift-day-cloud" />
            <g
              className="fill-none stroke-shift-day-bird"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M78 16l4 2 4-2" />
              <path d="M90 11l3.5 1.8 3.5-1.8" />
              <path d="M96 20l3.5 1.8 3.5-1.8" />
            </g>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="size-10">
              <circle cx="12" cy="12" r="8" className="fill-shift-day-sun" />
              <circle cx="12" cy="12" r="4.5" className="fill-shift-day-sun-core" />
            </svg>
          </span>
        </>
      ) : (
        <>
          <svg className="absolute inset-0 size-full">
            {stars.map(([cx, cy, r]) => (
              <circle
                key={`${cx}-${cy}`}
                cx={`${cx}%`}
                cy={`${cy}%`}
                r={r}
                className="fill-shift-night-star"
              />
            ))}
          </svg>
          <svg
            viewBox="0 0 180 100"
            preserveAspectRatio="xMinYMax meet"
            className="absolute bottom-0 left-0 h-[78%] w-[72%]"
          >
            <path
              d="M0 100V62L34 18l28 34 24-22 36 46 28-20L180 100Z"
              className="fill-shift-night-mountain"
            />
            <path
              d="M0 100l12-28 32-34 26 30 34-26L150 100Z"
              className="fill-shift-night-mountain-front"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="size-10">
              <path
                d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
                className="fill-shift-night-moon"
              />
            </svg>
          </span>
        </>
      )}
    </span>
  );
}
