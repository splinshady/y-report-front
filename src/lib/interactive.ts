export const controlClassName =
  "cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[color,background-color,opacity,box-shadow,filter,transform] duration-150 ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40";

export const pressClassName = "active:scale-[0.98] motion-reduce:active:scale-100 disabled:active:scale-100";

export const filledControlClassName = `${controlClassName} ${pressClassName} hover:opacity-90 active:opacity-80`;

export const quietControlClassName = `${controlClassName} ${pressClassName} hover:bg-accent hover:text-accent-foreground active:bg-accent`;
