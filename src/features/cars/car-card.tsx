import type { ComponentProps } from "react";
import { Link } from "@tanstack/react-router";
import { CarFrontIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { controlClassName, pressClassName } from "../../lib/interactive";
import { paths } from "../../routes/paths";

function CarCardFace({ plate, photoUrl }: { plate: string; photoUrl?: string | null }) {
  return (
    <span className="relative block aspect-[16/10] overflow-hidden bg-muted">
      {photoUrl ? (
        <img
          src={photoUrl}
          alt=""
          className="size-full object-cover transition-transform duration-300 ease-out group-hover/car:scale-[1.04]"
        />
      ) : (
        <span className="flex size-full items-center justify-center bg-muted">
          <CarFrontIcon className="size-12 text-muted-foreground/70" aria-hidden />
        </span>
      )}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 flex justify-center p-3">
        <span className="inline-flex max-w-full items-center rounded-md border border-black/10 bg-white px-2.5 py-1 font-sans text-sm font-semibold tracking-[0.16em] text-neutral-950 shadow-md">
          <span className="truncate">{plate}</span>
        </span>
      </span>
    </span>
  );
}

const carCardClassName = (selected: boolean) =>
  cn(
    "group/car block w-full overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm",
    controlClassName,
    pressClassName,
    "hover:shadow-md",
    selected && "border-foreground ring-2 ring-foreground/20",
  );

export function CarCard({
  plate,
  photoUrl,
  selected = false,
  className,
  ...props
}: {
  plate: string;
  photoUrl?: string | null;
  selected?: boolean;
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-selected={selected ? "true" : "false"}
      className={cn(carCardClassName(selected), className)}
      {...props}
    >
      <CarCardFace plate={plate} photoUrl={photoUrl} />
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
      className={cn(carCardClassName(false), className)}
    >
      <CarCardFace plate={plate} photoUrl={photoUrl} />
    </Link>
  );
}
