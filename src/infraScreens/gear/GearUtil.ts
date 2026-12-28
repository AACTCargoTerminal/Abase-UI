import type { TableRow } from "../../Util/Type";
import { getInt } from "../../Util/Util";
import dayjs from "dayjs";

export function groupItems(rows: TableRow[]): [string, TableRow[]][] {
  const map: Record<string, TableRow[]> = {};
  [...rows]
    .sort((a, b) => getInt(a["ITEM_GROUP_SEQ"]) - getInt(b["ITEM_GROUP_SEQ"]))
    .forEach((d) => (map[d["ITEM_GROUP_NAME"] || ""] ||= []).push(d));
  return Object.entries(map);
}

export const cx = (...a: (string | false | null | undefined)[]) =>
  a.filter(Boolean).join(" ");

export const codeKey = (value: any) => ({
  key: "CODE_CODE",
  showKey: "0",
  value,
});

export const MODAL_BODY =
  "flex flex-col gap-3 px-6 py-4 text-[clamp(12px,0.7vw,14px)] break-keep text-slate-700";

export const applyLabel = (r: TableRow) =>
  `${r["APPLY_TYPE_NAME"]} 건 · ${r["APPLY_NO"]}`;

export const payDate = (r: TableRow) =>
  r["PAYDAY_YN"] === "Y" && r["PAY_DATE"] ? dayjs(r["PAY_DATE"]) : null;

export function formatDateTimeMinute(value: any) {
  const text = String(value || "").trim();
  if (!text) return "";
  return text.replace("T", " ").substring(0, 16);
}

export function formatDate(value: any) {
  return formatDateTimeMinute(value).substring(0, 10);
}

export function formatTime(value: any) {
  const text = String(value || "").trim();
  return text.length === 4
    ? `${text.substring(0, 2)}:${text.substring(2)}`
    : text;
}

export function pickupDayRows(slots: TableRow[]): TableRow[] {
  const seen = new Set<string>();
  return slots
    .filter((s) => !seen.has(s["VISIT_DATE"]) && !!seen.add(s["VISIT_DATE"]))
    .map((s) => ({
      CODE_CODE: s["VISIT_DATE"],
      CODE_NAME: s["VISIT_DATE_NAME"],
    }));
}

export const pickupTimeRows = (slots: TableRow[], date: string): TableRow[] =>
  slots
    .filter((s) => s["VISIT_DATE"] === date)
    .map((s) => ({
      CODE_CODE: s["VISIT_TIME"],
      CODE_NAME: s["VISIT_TIME_NAME"],
    }));

export const pickupLeadHour = (slots: TableRow[]) =>
  slots[0]?.["LEAD_HOUR"] ?? "";

export const sizesOf = (sizes: TableRow[], itemCode: string) =>
  sizes.filter((z) => z["ITEM_CODE"] === itemCode);

export const sizeNameOf = (
  sizes: TableRow[],
  itemCode: string,
  sizeCode: string,
) =>
  sizesOf(sizes, itemCode).find((z) => z["CODE_CODE"] === sizeCode)?.[
    "CODE_NAME"
  ] || sizeCode;

export function normalizeGearRows(rows: TableRow[]): TableRow[] {
  return rows.map((r) => ({
    ...r,
    APPLY_TIME: formatDateTimeMinute(r["APPLY_TIME"]),
    ISSUE_TIME: formatDateTimeMinute(r["ISSUE_TIME"]),
    AGREE_TIME: formatDateTimeMinute(r["AGREE_TIME"]),
    UPDATED_TIME: formatDateTimeMinute(r["UPDATED_TIME"]),
    COMPLETE_TIME: formatDateTimeMinute(r["COMPLETE_TIME"]),
    PROCESS_TIME: formatDateTimeMinute(r["PROCESS_TIME"]),
    VISIT_DATE: formatDate(r["VISIT_DATE"]),
    VISIT_TIME_TXT: formatTime(r["VISIT_TIME"]),
  }));
}

export function cancelStatusName(r: TableRow) {
  return r["ADMIN_CANCEL_YN"] === "Y" ? "총무팀 취소" : "본인 취소";
}

export function downloadBase64(base64: string, fileName: string) {
  const byteCharacters = atob(base64);
  const byteArray = new Uint8Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteArray[i] = byteCharacters.charCodeAt(i);
  }
  const blob = new Blob([byteArray], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

/* ===== 신청 목록 (APPLY L010) ===== */

export const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

export function itemTitle(rows: TableRow[]) {
  if (rows.length === 0) return "품목 없음";
  return rows.length === 1
    ? rows[0]["ITEM_NAME"]
    : `${rows[0]["ITEM_NAME"]} 외 ${rows.length - 1}개`;
}

export const totalText = (rows: TableRow[], qtyKey: string) =>
  `총 ${rows.length}종 ${rows.reduce((n, d) => n + Number(d[qtyKey] || 0), 0)}개`;

export function visitText(r: TableRow) {
  const d = dayjs(formatDate(r["VISIT_DATE"]));
  return d.isValid()
    ? `${d.month() + 1}월 ${d.date()}일 (${WEEK[d.day()]}) ${formatTime(r["VISIT_TIME"])}`
    : "";
}

export function changeUntil(r: TableRow) {
  const m = dayjs(r["CHANGE_UNTIL"]);
  return r["CHANGE_UNTIL"] && m.isValid()
    ? `${m.month() + 1}/${m.date()} ${m.format("HH:mm")}`
    : "";
}

/* ===== 신청 상태 ===== */

export function daysLeft(d?: dayjs.Dayjs | null) {
  if (!d || !d.isValid()) return null;
  const n = d.startOf("day").diff(dayjs().startOf("day"), "day");
  return n < 0 ? null : n;
}

export const dLeft = (n: number | null) =>
  n === null ? null : n === 0 ? "오늘" : `D-${n}`;

export const visitDay = (r: TableRow) => dayjs(formatDate(r["VISIT_DATE"]));

export const dayText = (d: dayjs.Dayjs) =>
  `${d.month() + 1}월 ${d.date()}일 (${WEEK[d.day()]})`;

export type ApplyStatus = "APPLY" | "PARTIAL" | "ISSUED" | "NOSHOW" | "CANCEL";
export const statusOf = (r: TableRow) => r["APPLY_STATUS"] as ApplyStatus;

export type ApplyView = {
  status: ApplyStatus;
  past: boolean;
  payDay: dayjs.Dayjs | null;
  left: string | null;
  today: boolean;
  needPick: boolean;
  visiting: boolean;
  pill: { txt: string; color: string };
  when: string;
  whenLabel: string;
  whenText: string;
  canChange: boolean;
  side: { label: string; text: string };
};

export function applyView(r: TableRow): ApplyView {
  const status = statusOf(r);
  const past = r["PAST_YN"] === "Y";
  const payDay = payDate(r);
  const visiting = !payDay && !!r["VISIT_DATE"];
  const days = past
    ? null
    : daysLeft(payDay || (r["VISIT_DATE"] ? visitDay(r) : null));
  const left = dLeft(days);
  const today = days === 0;
  const needPick = r["NEED_PICKUP_YN"] === "Y";
  const canChange = r["CHANGE_VISIT_YN"] === "Y";

  let pill = {
    txt: r["APPLY_STATUS_NAME"],
    color: "bg-slate-100 text-slate-600",
  };
  if (status === "CANCEL")
    pill = { txt: cancelStatusName(r), color: "bg-slate-100 text-slate-400" };
  else if (status === "NOSHOW") pill.color = "bg-rose-50 text-rose-700";
  else if (status === "ISSUED" || status === "PARTIAL")
    pill.txt = r["APPLY_STATUS_NAME"];
  else if (r["CHECKING_YN"] === "Y") pill.txt = "확인 중";
  else if (needPick)
    pill = { txt: "예약 필요", color: "bg-blue-50 text-blue-700" };
  else {
    pill.txt = `${visiting ? "방문 예정" : "지급 대기"}${left ? ` · ${left}` : ""}`;
    if (today) pill.color = "bg-rose-50 text-rose-700";
    else if (visiting) pill.color = "bg-emerald-50 text-emerald-700";
  }

  const when =
    status === "ISSUED"
      ? `${formatDate(r["COMPLETE_TIME"])} 지급`
      : status === "NOSHOW"
        ? `${formatDate(r["VISIT_DATE"])} 미방문`
        : status !== "CANCEL" && payDay
          ? `${dayText(payDay)} 지급`
          : status !== "CANCEL" && r["VISIT_DATE"]
            ? `${visitText(r)} 방문`
            : `${formatDate(r["APPLY_TIME"])} 신청`;

  const whenLabel = past ? "결과" : payDay ? "지급 예정일" : "방문 예약";
  const whenText = past
    ? when
    : payDay
      ? dayText(payDay)
      : r["VISIT_DATE"]
        ? visitText(r)
        : needPick
          ? "예약 전"
          : "지급 대기";
  const side = past
    ? { label: "신청일", text: formatDate(r["APPLY_TIME"]) }
    : canChange
      ? { label: "예약 변경 기한", text: `${changeUntil(r)}까지` }
      : {
          label: "안내",
          text:
            r["CHECKING_YN"] === "Y"
              ? "총무팀에서 방문 여부를 확인하고 있습니다"
              : needPick
                ? "받으러 올 날짜를 예약해 주세요"
                : "지급을 기다리고 있습니다",
        };

  return {
    status,
    past,
    payDay,
    left,
    today,
    needPick,
    visiting,
    pill,
    when,
    whenLabel,
    whenText,
    canChange,
    side,
  };
}

/* ===== 화면 공통 클래스 ===== */

export const FONT = "clamp(11px,0.65vw,13px)";

export const C = {
  title: "font-semibold text-slate-900",
  sub: "text-slate-500",
  note: "text-[0.9em] text-slate-500",
  bigNum: "text-[1.25em] font-bold tabular-nums",
  box: "rounded-md border border-slate-200 p-4",
};
