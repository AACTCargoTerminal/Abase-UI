import type { TableRow } from "../../Util/Type";
import dayjs from "dayjs";

export type GearNames = {
  season?: Record<string, string>;
  item?: Record<string, string>;
  size?: Record<string, string>;
  dept?: Record<string, string>;
  applyType?: Record<string, string>; //신청 유형
  status?: Record<string, string>; //신청 상태
  reason?: Record<string, string>; //교체 사유
};

//신청 유형 · 상태 · 교체 사유 이름 (고정값)
//순서 = 상태 카드 순서
export const APPLY_TYPE_NAME: Record<string, string> = {
  INITIAL: "최초",
  REGULAR: "정기",
  REPLACE: "교체",
};
export const APPLY_STATUS_NAME: Record<string, string> = {
  APPLY: "신청",
  PARTIAL: "부분지급",
  ISSUED: "지급완료",
  NOSHOW: "미방문",
  CANCEL: "취소",
};
//품목 상태
export const DETAIL_STATUS_NAME: Record<string, string> = {
  WAIT: "지급대기",
  PARTIAL: "일부지급",
  ISSUED: "지급완료",
  CLOSED: "제외종료",
  RESERVE: "반납대기",
  RETURNED: "반납완료",
  NOSHOW: "미방문",
  CANCEL: "취소",
};
//처리 이력
export const PROCESS_TYPE_NAME: Record<string, string> = {
  APPLY: "신청",
  ISSUE: "지급",
  CORRECT: "수량 정정",
  CLOSE: "제외종료",
  RETURN: "반납",
  NOSHOW: "미방문",
  CANCEL: "취소",
  IN: "입고",
  SET: "재고 조정",
};
export const REPLACE_REASON_NAME: Record<string, string> = {
  DAMAGE: "파손",
  LOSS: "분실",
  SIZE: "사이즈 변경",
  ETC: "기타",
};
//교체 사유 목록
export const REPLACE_REASON_ROWS: TableRow[] = Object.entries(
  REPLACE_REASON_NAME,
).map(([code, name]) => ({ CODE_CODE: code, CODE_NAME: name }));

//공통코드 목록 → { 코드: 이름 }
export function toNameMap(rows: TableRow[]): Record<string, string> {
  return rows.reduce(
    (acc, r) => {
      acc[r["CODE_CODE"]] = r["CODE_NAME"];
      return acc;
    },
    {} as Record<string, string>,
  );
}

//고정값 이름
export function gcodeNames(): GearNames {
  return {
    applyType: APPLY_TYPE_NAME,
    status: APPLY_STATUS_NAME,
    reason: REPLACE_REASON_NAME,
  };
}

//YYYY-MM-DD HH:mm
export function formatDateTimeMinute(value: any) {
  const text = String(value || "").trim();
  if (!text) return "";
  return text.replace("T", " ").substring(0, 16);
}

export function formatDate(value: any) {
  return formatDateTimeMinute(value).substring(0, 10);
}

//HHMI → HH:MI
export function formatTime(value: any) {
  const text = String(value || "").trim();
  return text.length === 4
    ? `${text.substring(0, 2)}:${text.substring(2)}`
    : text;
}

//방문 시간 : 09:30 ~ 17:30, 30분 단위, 점심 11:30 ~ 13:00 제외
export const PICKUP_TIMES = Array.from({ length: 17 }, (_, i) => {
  const m = 9 * 60 + 30 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}`;
});

export function pickupTimeRows(date: string): TableRow[] {
  return PICKUP_TIMES.filter((t) => !checkPickup(date, t)).map((t) => ({
    CODE_CODE: t,
    CODE_NAME: formatTime(t),
  }));
}

//방문 예약 확인 (문제 없으면 "") : 평일, 2시간 뒤부터, 7일 안
export const PICKUP_MAX_DAYS = 7;
export const pickupMaxDate = () =>
  dayjs().add(PICKUP_MAX_DAYS, "day").format("YYYYMMDD");

export function checkPickup(date: string, time: string) {
  if (!/^\d{8}$/.test(date)) return "방문일을 확인하세요.";
  if (!/^([01]\d|2[0-3])[0-5]\d$/.test(time)) return "방문시간을 확인하세요.";
  if (date > pickupMaxDate())
    return `방문 예약은 오늘부터 ${PICKUP_MAX_DAYS}일 뒤까지만 할 수 있습니다.`;
  const wk = dayjs(`${date.substring(0, 4)}-${date.substring(4, 6)}-${date.substring(6)}`).day();
  if (wk === 0 || wk === 6) return "주말(토 · 일)은 방문 예약을 할 수 없습니다.";
  if (date + time < dayjs().add(2, "hour").format("YYYYMMDDHHmm"))
    return "방문 예약은 지금부터 2시간 뒤 시간부터 할 수 있습니다.";
  if (time < "0930" || time > "1730")
    return "방문시간은 09:30 ~ 17:30 사이로 선택하세요.";
  if (time >= "1130" && time <= "1300")
    return "점심시간(11:30 ~ 13:00)은 예약할 수 없습니다.";
  return "";
}

//정기 지급일 (지급일 없으면 말일, 지급월 없으면 null)
export function regularPayDate(seasonRows: TableRow[], year: any, seasonCode: any) {
  const s = seasonRows.find((x) => x["CODE_CODE"] === seasonCode);
  if (!s?.["VALUE1_NUMBER"] || !year) return null;
  const month = dayjs(`${year}-${String(s["VALUE1_NUMBER"]).padStart(2, "0")}-01`);
  return s["VALUE2_NUMBER"] ? month.date(s["VALUE2_NUMBER"]) : month.endOf("month");
}

//지급일에 받는 신청 : 정기 · VISIT_TYPE PAYDAY
export function isPaydayApply(r: TableRow) {
  return r["APPLY_TYPE"] === "REGULAR" || r["VISIT_TYPE"] === "PAYDAY";
}

//방문 시각 지났는지
export function isVisitPassed(date: any, time: any) {
  const d = formatDate(date).replace(/\D/g, "");
  const t = String(time || "0000").trim();
  if (!/^\d{8}$/.test(d)) return false;
  return d + (/^\d{4}$/.test(t) ? t : "0000") < dayjs().format("YYYYMMDDHHmm");
}

//예약 변경 : 방문 2시간 전까지
export function canChangePickup(date: any, time: any) {
  const d = formatDate(date).replace(/\D/g, "");
  const t = String(time || "").trim();
  if (!/^\d{8}$/.test(d) || !/^\d{4}$/.test(t)) return true;
  const visit = dayjs(`${d.substring(0, 4)}-${d.substring(4, 6)}-${d.substring(6)}T${t.substring(0, 2)}:${t.substring(2)}:00`);
  return dayjs().isBefore(visit.subtract(2, "hour"));
}

export function seasonName(code: any, names: GearNames) {
  if (!code) return "";
  return names.season?.[code] || code; //ALL 포함
}

export function sizeName(code: any, names: GearNames) {
  if (!code || code === "NONE") return "-";
  return names.size?.[code] || code;
}

export function replaceReasonName(code: any, names: GearNames) {
  return names.reason?.[code] || code || "";
}

//표시용 *_NAME 붙이기
export function normalizeGearRows(
  rows: TableRow[],
  names: GearNames,
): TableRow[] {
  return rows.map((r) => ({
    ...r,
    APPLY_TYPE_NAME:
      names.applyType?.[r["APPLY_TYPE"]] || r["APPLY_TYPE"] || "",
    APPLY_STATUS_NAME:
      names.status?.[r["APPLY_STATUS"]] || r["APPLY_STATUS"] || "",
    SEASON_NAME: seasonName(r["ISSUE_SEASON_CODE"], names),
    DEPT_NAME: names.dept?.[r["DEPT_CODE"]] || r["DEPT_CODE"] || "",
    ITEM_NAME:
      r["ITEM_NAME"] || names.item?.[r["ITEM_CODE"]] || r["ITEM_CODE"] || "",
    SIZE_NAME: r["SIZE_NAME"] || sizeName(r["SIZE_CODE"], names),
    APPLY_TIME: formatDateTimeMinute(r["APPLY_TIME"]),
    ISSUE_TIME: formatDateTimeMinute(r["ISSUE_TIME"]),
    AGREE_TIME: formatDateTimeMinute(r["AGREE_TIME"]),
    UPDATED_TIME: formatDateTimeMinute(r["UPDATED_TIME"]),
    COMPLETE_TIME: formatDateTimeMinute(r["COMPLETE_TIME"]),
    PROCESS_TIME: formatDateTimeMinute(r["PROCESS_TIME"]),
    VISIT_DATE: formatDate(r["VISIT_DATE"]),
    VISIT_TIME_TXT: formatTime(r["VISIT_TIME"]),
    DETAIL_STATUS_NAME:
      DETAIL_STATUS_NAME[r["DETAIL_STATUS"]] || r["DETAIL_STATUS"] || "",
    PROCESS_TYPE_NAME:
      PROCESS_TYPE_NAME[r["PROCESS_TYPE"]] || r["PROCESS_TYPE"] || "",
    //REASON : 교체는 교체 사유, 그 밖엔 취소 사유
    REPLACE_REASON: r["APPLY_TYPE"] === "REPLACE" ? r["REASON"] || "" : "",
    CANCEL_REASON:
      r["APPLY_STATUS"] === "CANCEL"
        ? r["APPLY_TYPE"] === "REPLACE"
          ? cancelInRemark(r["REMARK"]).reason
          : r["REASON"] || ""
        : "",
    //교체 취소 : REMARK 에서 취소 사유 뺌
    REMARK:
      r["APPLY_STATUS"] === "CANCEL" && r["APPLY_TYPE"] === "REPLACE"
        ? cancelInRemark(r["REMARK"]).remark
        : r["REMARK"] || "",
  }));
}

//사유 있으면 총무팀 취소
export function cancelStatusName(r: TableRow) {
  return r["CANCEL_REASON"] ? "총무팀 취소" : "본인 취소";
}

//"비고 / 취소 사유: X" 나누기
function cancelInRemark(v: string | undefined) {
  const s = v || "";
  const key = "취소 사유: ";
  const i = s.lastIndexOf(key);
  if (i < 0) return { remark: s, reason: "" }; //사유 없음
  return {
    remark: s.slice(0, i).replace(/\s*\/\s*$/, ""),
    reason: s.slice(i + key.length),
  };
}

//base64 → 파일 다운로드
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

//예약 변경 : 방문 예약 건, 지급 전
export const canPickup = (r: TableRow) =>
  ["INITIAL", "REPLACE"].includes(r["APPLY_TYPE"]) &&
  !isPaydayApply(r) &&
  ["APPLY", "PARTIAL"].includes(r["APPLY_STATUS"]);

//신청 취소 : 방문 예약 건, 지급 전 · 방문 시각 전
export const canCancel = (r: TableRow) =>
  !isPaydayApply(r) &&
  r["APPLY_STATUS"] === "APPLY" &&
  !isVisitPassed(r["VISIT_DATE"], r["VISIT_TIME"]);

//정기 사이즈 변경 마감 = 지급일
export const sizeDeadline = (r: TableRow, seasonRows: TableRow[]) =>
  regularPayDate(seasonRows, r["ISSUE_BASE_YEAR"], r["ISSUE_SEASON_CODE"]);

//사이즈 변경 : 지급 전, 정기는 지급일 · 그 밖엔 방문 시각까지
export const canSizeChange = (r: TableRow, seasonRows: TableRow[]) => {
  if (r["APPLY_STATUS"] !== "APPLY") return false;
  if (!isPaydayApply(r)) {
    if (!["INITIAL", "REPLACE"].includes(r["APPLY_TYPE"])) return false;
    return !isVisitPassed(r["VISIT_DATE"], r["VISIT_TIME"]);
  }
  const d = sizeDeadline(r, seasonRows);
  return !d || !dayjs().isAfter(d, "day");
};

//방문 시각 지났는데 지급 전
export const checking = (r: TableRow) =>
  !isPaydayApply(r) &&
  r["APPLY_STATUS"] === "APPLY" &&
  !!r["VISIT_DATE"] &&
  isVisitPassed(r["VISIT_DATE"], r["VISIT_TIME"]);

//품목 제목 : 춘추 상의 외 2개
export function itemTitle(rows: TableRow[]) {
  if (rows.length === 0) return "품목 없음";
  return rows.length === 1
    ? rows[0]["ITEM_NAME"]
    : `${rows[0]["ITEM_NAME"]} 외 ${rows.length - 1}개`;
}

//방문 일시 : 11월 10일 (월) 14:00
export function visitText(r: TableRow) {
  const d = dayjs(formatDate(r["VISIT_DATE"]));
  return d.isValid()
    ? `${d.month() + 1}월 ${d.date()}일 (${WEEK[d.day()]}) ${formatTime(r["VISIT_TIME"])}`
    : "";
}

//예약 변경 마감 = 방문 2시간 전
export function changeUntil(r: TableRow) {
  const d = formatDate(r["VISIT_DATE"]).replace(/\D/g, "");
  const t = String(r["VISIT_TIME"] || "");
  if (!/^\d{8}$/.test(d) || !/^\d{4}$/.test(t)) return "";
  const m = dayjs(`${d.substring(0, 4)}-${d.substring(4, 6)}-${d.substring(6)}T${t.substring(0, 2)}:${t.substring(2)}:00`).subtract(2, "hour");
  return `${m.month() + 1}/${m.date()} ${m.format("HH:mm")}`;
}

export function dDay(r: TableRow) {
  const d = dayjs(formatDate(r["VISIT_DATE"]));
  if (!d.isValid()) return null;
  const n = d.startOf("day").diff(dayjs().startOf("day"), "day");
  return n === 0 ? "오늘" : n > 0 ? `D-${n}` : "지남";
}

//방문 예약 : 고를 수 있는 날 = 7일 안, 가능한 시간이 있는 평일
export const pickupDayList = () =>
  Array.from({ length: PICKUP_MAX_DAYS + 1 }, (_, i) => dayjs().add(i, "day").format("YYYYMMDD")).filter(
    (d) => pickupTimeRows(d).length > 0,
  );

//이번 주 월요일부터 2주 평일 (주말이면 다음 주)
export function pickupCalList() {
  const t = dayjs().startOf("day");
  const wd = t.day(); //0 일 ~ 6 토
  const start = wd === 6 ? t.add(2, "day") : wd === 0 ? t.add(1, "day") : t.subtract(wd - 1, "day");
  return Array.from({ length: 10 }, (_, i) => start.add(Math.floor(i / 5) * 7 + (i % 5), "day").format("YYYYMMDD"));
}
