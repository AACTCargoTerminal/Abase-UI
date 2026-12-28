import type { ReactNode } from "react";

const cx = (...a: (string | false | null | undefined)[]) =>
  a.filter(Boolean).join(" ");

export function Badge({
  txt,
  className,
  dot,
}: {
  txt: ReactNode;
  className?: string;
  dot?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-semibold tabular-nums",
        className,
      )}>
      {dot && <span className={cx("h-1.5 w-1.5 rounded-full", dot)} />}
      {txt}
    </span>
  );
}
