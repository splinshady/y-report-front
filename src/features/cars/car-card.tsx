import type { ComponentProps } from "react";
import { Link } from "@tanstack/react-router";
import { CarFrontIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { controlClassName, pressClassName } from "../../lib/interactive";
import { paths } from "../../routes/paths";

export type CarCardLayout = "card" | "header";

function CarPhoto({
  photoUrl,
  size,
}: {
  photoUrl?: string | null;
  size: "card" | "header";
}) {
  const iconClass = size === "header" ? "size-5" : "size-12";
  return photoUrl ? (
    <img src={photoUrl} alt="" className="size-full object-cover" />
  ) : (
    <span className="flex size-full items-center justify-center bg-muted">
      <CarFrontIcon className={`${iconClass} text-muted-foreground/70`} aria-hidden />
    </span>
  );
}

function CarCardFace({
  plate,
  photoUrl,
  layout,
}: {
  plate: string;
  photoUrl?: string | null;
  layout: CarCardLayout;
}) {
  if (layout === "header") {
    return (
      <span className="flex min-h-touch items-center gap-2 px-2 py-1.5">
        <span className="size-9 shrink-0 overflow-hidden rounded-md bg-muted">
          <CarPhoto photoUrl={photoUrl} size="header" />
        </span>
        <span className="truncate font-sans text-sm font-semibold tracking-[0.08em]">{plate}</span>
      </span>
    );
  }

  return (
    <span className="relative block aspect-[16/10] overflow-hidden bg-muted">
      <span className="block size-full transition-transform duration-300 ease-out group-hover/car:scale-[1.04]">
        <CarPhoto photoUrl={photoUrl} size="card" />
      </span>
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 flex justify-center p-3">
        <span className="inline-flex max-w-full items-center rounded-md border border-black/10 bg-white px-2.5 py-1 font-sans text-sm font-semibold tracking-[0.16em] text-neutral-950 shadow-md">
          <span className="truncate">{plate}</span>
        </span>
      </span>
    </span>
  );
}

const carCardClassName = (selected: boolean, layout: CarCardLayout) =>
  cn(
    "group/car block overflow-hidden border border-border bg-card text-left shadow-sm",
    controlClassName,
    pressClassName,
    layout === "header"
      ? "w-auto max-w-full shrink-0 rounded-xl hover:bg-accent"
      : "w-full rounded-2xl hover:shadow-md",
    selected && "border-foreground ring-2 ring-foreground/20",
  );

export function CarCard({
  plate,
  photoUrl,
  selected = false,
  layout = "card",
  className,
  ...props
}: {
  plate: string;
  photoUrl?: string | null;
  selected?: boolean;
  layout?: CarCardLayout;
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-selected={selected ? "true" : "false"}
      data-layout={layout}
      className={cn(carCardClassName(selected, layout), className)}
      {...props}
    >
      <CarCardFace plate={plate} photoUrl={photoUrl} layout={layout} />
    </button>
  );
}

export function CarCardLink({
  plate,
  photoUrl,
  carId,
  className,
}: {
  plate: string;
  photoUrl?: string | null;
  carId: string;
  className?: string;
}) {
  return (
    <Link
      to={paths.carSettings}
      params={{ carId }}
      className={cn(carCardClassName(false, "card"), className)}
    >
      <CarCardFace plate={plate} photoUrl={photoUrl} layout="card" />
    </Link>
  );
}
