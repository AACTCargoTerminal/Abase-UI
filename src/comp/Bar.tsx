import { PiCheckBold } from "react-icons/pi";

const cx = (...a: (string | false | null | undefined)[]) =>
  a.filter(Boolean).join(" ");

export function StepBar({
  steps,
  cur,
  finished = false,
  doneBg = "bg-slate-800",
}: {
  steps: { label: string; sub?: string }[];
  cur: number;
  finished?: boolean;
  doneBg?: string;
}) {
  const done = (i: number) => (finished ? i <= cur : i < cur);
  return (
    <ol className="flex shrink-0 items-center gap-1.5 text-[0.9em]">
      {steps.map((st, i) => (
        <li key={st.label} className="flex items-center gap-1.5">
          {i > 0 && (
            <span
              className={cx(
                "h-0.5 w-6 rounded-full",
                done(i) || i === cur ? "bg-slate-400" : "bg-slate-200",
              )}
            />
          )}
          <span
            title={st.sub || undefined}
            className={cx(
              "flex items-center gap-1 whitespace-nowrap",
              done(i)
                ? "text-slate-800"
                : i === cur
                  ? "font-semibold text-blue-700"
                  : "text-slate-400",
            )}>
            {done(i) ? (
              <span
                className={cx(
                  "flex h-4 w-4 items-center justify-center rounded-full text-white",
                  doneBg,
                )}>
                <PiCheckBold className="h-2.5 w-2.5" />
              </span>
            ) : (
              <span
                className={cx(
                  "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold leading-none tabular-nums",
                  i === cur
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-400",
                )}>
                {i + 1}
              </span>
            )}
            {st.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
