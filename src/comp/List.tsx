import type { ReactNode } from "react";

// 목록 한 줄 (on은 선택됨, off는 취소선)
export function ListItem({
  mark,
  title,
  sub,
  right,
  on = false,
  off = false,
  onClick,
}: {
  mark?: string;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  on?: boolean;
  off?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={on}
      onClick={onClick}
      className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300 ${
        on
          ? "bg-blue-50/60 shadow-[inset_3px_0_0_#2563eb]"
          : "hover:bg-slate-50"
      }`}>
      {mark && (
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[0.9em] font-semibold ${
            on
              ? "bg-white text-blue-700 ring-1 ring-inset ring-blue-200"
              : "bg-slate-100 text-slate-600"
          }`}>
          {mark}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={`truncate font-semibold ${off ? "text-slate-400 line-through" : "text-slate-900"}`}>
          {title}
        </span>
        {sub && (
          <span className="truncate tabular-nums text-slate-500">{sub}</span>
        )}
      </span>
      {right}
    </button>
  );
}

// 회색 목록 (scroll은 길면 안에서 스크롤)
export function ListBox({
  rows,
  scroll = false,
}: {
  rows: { label: ReactNode; value: ReactNode }[];
  scroll?: boolean;
}) {
  return (
    <div
      className={`flex flex-col divide-y divide-slate-100 rounded-lg bg-slate-50 px-3 ${
        scroll ? "max-h-[14rem] shrink-0 overflow-y-auto" : ""
      }`}>
      {rows.map((r, i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-2">
          <span className="truncate text-slate-600">{r.label}</span>
          <span className="flex shrink-0 items-center gap-2">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

// 칸 제목이 있는 목록 (grid는 칸 너비, 모바일은 small만 나옴)
export function ListTable({
  heads,
  grid,
  rows,
  pc = true,
}: {
  heads: string[];
  grid: string;
  rows: { key: string; cells: ReactNode[]; small: ReactNode }[];
  pc?: boolean;
}) {
  const line = "border-b border-slate-100 px-4";
  const cols = `grid items-center gap-3 ${grid}`;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {pc && (
        <div
          className={`${cols} ${line} bg-slate-50 py-2 text-[0.9em] font-semibold text-slate-500`}>
          {heads.map((h, i) => (
            <span key={i}>{h}</span>
          ))}
        </div>
      )}
      <div
        className={`overflow-y-auto ${pc ? "max-h-[30rem]" : "max-h-[24rem]"}`}>
        {rows.map((r) =>
          pc ? (
            <div key={r.key} className={`${cols} ${line} py-2.5 last:border-0`}>
              {r.cells.map((c, i) => (
                <div key={i} className="min-w-0">
                  {c}
                </div>
              ))}
            </div>
          ) : (
            <div
              key={r.key}
              className={`flex items-center gap-3 py-3 last:border-0 ${line}`}>
              {r.small}
            </div>
          ),
        )}
      </div>
    </div>
  );
}
