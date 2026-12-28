import type { ReactNode } from "react";
import type { IconType } from "react-icons";

// 색 있는 안내 (right는 오른쪽 버튼)
const noticeColor = {
  red: "border-rose-100 bg-rose-50/40 text-rose-700",
  amber: "border-amber-100 bg-amber-50/40 text-amber-800",
  blue: "border-blue-100 bg-blue-50/40 font-semibold text-slate-900",
};

export function NoticeBox({
  color,
  children,
  right,
}: {
  color: keyof typeof noticeColor;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 ${noticeColor[color]}`}>
      <span>{children}</span>
      {right}
    </div>
  );
}

// 내역이 없을 때
export function EmptyBox({
  icon: Icon,
  title,
  sub,
}: {
  icon?: IconType;
  title: string;
  sub?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-200 bg-white py-14 text-slate-400">
      {Icon && <Icon className="mb-1 h-8 w-8 text-slate-300" />}
      <span className="font-semibold text-slate-600">{title}</span>
      {sub && <span>{sub}</span>}
    </div>
  );
}
