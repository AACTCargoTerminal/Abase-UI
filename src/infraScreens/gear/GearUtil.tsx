import type React from "react";
import type {
  BtnFunType,
  DeviceType,
  TableHeaderType,
  TableRow,
} from "../../Util/Type";
import { openModal } from "../../Util/Util";
import { CommonDropDown } from "../../comp/DropDown";
import { ModalCust } from "../../comp/Common";
import { Btn } from "../../comp/Btn";
import { PiTShirtLight, PiCheckBold } from "react-icons/pi";
import dayjs from "dayjs";

export const ITEM_GROUP_NAME: Record<string, string> = {
  TOP: "상의",
  BOTTOM: "하의",
  SHOES: "신발",
  ETC: "기타",
};
export function groupItems(rows: TableRow[]): [string, TableRow[]][] {
  const map: Record<string, TableRow[]> = {};
  rows.forEach((d) => {
    const g = d["SIZE_TYPE"];
    const key = g && ITEM_GROUP_NAME[g] ? g : "ETC";
    (map[key] ||= []).push(d);
  });
  return Object.keys(ITEM_GROUP_NAME)
    .filter((g) => map[g])
    .map((g) => [g, map[g]]);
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

export function dLeft(d?: dayjs.Dayjs | null) {
  if (!d || !d.isValid()) return null;
  const n = d.startOf("day").diff(dayjs().startOf("day"), "day");
  return n < 0 ? null : n === 0 ? "오늘" : `D-${n}`;
}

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
  const left = past
    ? null
    : dLeft(payDay || (r["VISIT_DATE"] ? visitDay(r) : null));
  const needPick = r["NEED_PICKUP_YN"] === "Y";
  const canChange = r["CHANGE_VISIT_YN"] === "Y";

  let pill = {
    txt: r["APPLY_STATUS_NAME"],
    color: "bg-slate-100 text-slate-600",
  };
  if (status === "CANCEL")
    pill = { txt: cancelStatusName(r), color: "bg-slate-100 text-slate-400" };
  else if (status === "NOSHOW") pill.color = "bg-rose-50 text-rose-700";
  else if (status === "ISSUED") pill.txt = r["APPLY_STATUS_NAME"];
  else if (r["CHECKING_YN"] === "Y") pill.txt = "확인 중";
  else if (status === "PARTIAL") pill.txt = "부분 지급";
  else if (needPick)
    pill = { txt: "예약 필요", color: "bg-blue-50 text-blue-700" };
  else {
    pill.txt = `${visiting ? "방문 예정" : "지급 대기"}${left ? ` · ${left}` : ""}`;
    if (left === "오늘") pill.color = "bg-rose-50 text-rose-700";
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

/* ===== 화면 조각 ===== */

export const FONT = "clamp(11px,0.65vw,13px)";
const SIZE_W = `calc(6.5 * ${FONT})`;
const SIZE_HEADER: TableHeaderType[] = [
  { key: "CODE_NAME", value: "", w: SIZE_W },
];

export const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300";

export const C = {
  body: "break-keep text-slate-700",
  title: "font-semibold text-slate-900",
  sub: "text-slate-500",
  note: "text-[0.9em] text-slate-500",
  card: "rounded-xl border border-slate-200 bg-white",
  empty:
    "flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-200 bg-white py-14 text-slate-400",
  emptyIcon: "mb-1 h-8 w-8 text-slate-300",
  emptyTitle: "font-semibold text-slate-600",
  grayList:
    "flex flex-col divide-y divide-slate-100 rounded-lg bg-slate-50 px-3",
  grayRow: "flex items-center justify-between gap-3 py-2",
  rowText: "flex min-w-0 flex-1 flex-col gap-0.5",
  rowSub: "truncate tabular-nums text-slate-500",
  rowLine: "border-b border-slate-100 px-4 last:border-0",
  bigNum: "text-[1.25em] font-bold tabular-nums",
  sumCell: "flex min-w-0 flex-col items-center gap-1 px-4 py-3 text-center",
  tile: "flex min-w-0 items-center gap-2.5 rounded-lg bg-slate-50 px-2 py-1.5",
  sizeBox:
    "flex h-[2.4em] w-[6.5em] shrink-0 items-center justify-center truncate rounded-md bg-white px-1.5 font-bold tabular-nums ring-1 ring-inset ring-slate-200",
  pill: "shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.9em] font-semibold tabular-nums",
  tabBtn: "h-[2.2rem] rounded-sm border px-4 transition-colors",
  tabOn: "border-blue-500 bg-blue-50 font-bold text-blue-500",
  tabOff: "border-gray-300 bg-white text-gray-700 hover:bg-slate-50",
  box: "rounded-md border border-slate-200 p-4",
  warn: "rounded-md border px-3 py-2",
  cardSm: "rounded-lg border border-slate-200 bg-white",
  rowGrid: "col-span-3 grid grid-cols-subgrid items-center px-6",
};
const titleCls = (r: TableRow) =>
  cx(
    "truncate font-semibold",
    statusOf(r) === "CANCEL" ? "text-slate-400 line-through" : "text-slate-900",
  );

const FIELD_W = "19rem";
export const LABEL_W = "6.75rem";
export const FORM_SIZE_HEADER: TableHeaderType[] = [
  { key: "CODE_NAME", value: "", w: "8rem" },
];

export const STATUS_DOT: Record<string, string> = {
  ISSUED: "bg-emerald-500",
  PARTIAL: "bg-blue-500",
  APPLY: "bg-amber-400",
  NOSHOW: "bg-rose-400",
};
export const PICK_HEADER: TableHeaderType[] = [
  { key: "CODE_NAME", value: "", w: "11rem" },
];

function viewClick(r: TableRow) {
  openModal({
    array: [
      {
        id: "GEAR_APPLY_VIEW",
        name: `신청 상세 (${r["APPLY_NO"]})`,
        param: { gearApplySid: r["GEAR_APPLY_SID"] },
      },
    ],
  });
}

export function Field({ children }: { children: React.ReactNode }) {
  return (
    <div className="mainInput" style={{ width: FIELD_W }}>
      {children}
    </div>
  );
}

export function EmptyBox({
  title,
  sub,
}: {
  title: string;
  sub?: string | false;
}) {
  return (
    <div className={C.empty}>
      <PiTShirtLight className={C.emptyIcon} />
      <span className={C.emptyTitle}>{title}</span>
      {sub && <span>{sub}</span>}
    </div>
  );
}

function SumCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className={C.sumCell}>
      <span className={C.sub}>{label}</span>
      {children}
    </div>
  );
}

export function ConfirmBox({
  open,
  title,
  btn,
  btnType = "SAVE",
  ask,
  sub,
  deviceType,
  onOk,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  btn: string;
  btnType?: BtnFunType;
  ask: string;
  sub?: string | null | false;
  deviceType: DeviceType;
  onOk: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <ModalCust
      open={open}
      size="sm"
      title={title}
      selectNod={0}
      childrenTitle={{
        0: [
          <Btn
            key="ok"
            txt={btn}
            type={btnType}
            deviceType={deviceType}
            onClick={onOk}
          />,
        ],
      }}
      onClose={onClose}>
      {open && (
        <div className={MODAL_BODY}>
          <span className={C.title}>{ask}</span>
          {sub && <span className={C.sub}>{sub}</span>}
          {children}
        </div>
      )}
    </ModalCust>
  );
}

export function PastList({
  rows: list,
  rowsOf,
  pc,
  deviceType,
}: {
  rows: TableRow[];
  rowsOf: (r: TableRow) => TableRow[];
  pc: boolean;
  deviceType: DeviceType;
}) {
  return (
    <div className={cx("overflow-hidden", C.card)}>
      {pc && (
        <div
          className={cx(
            PAST_GRID,
            C.rowLine,
            "border-b bg-slate-50 py-2 text-[0.9em] font-semibold text-slate-500",
          )}>
          <span>유형</span>
          <span>신청</span>
          <span>품목</span>
          <span>일자</span>
          <span>상태</span>
          <span />
        </div>
      )}
      <div
        className={cx(
          "overflow-y-auto",
          pc ? "max-h-[30rem]" : "max-h-[24rem]",
        )}>
        {list.map((r) => (
          <ApplyPastRow
            key={String(r["GEAR_APPLY_SID"])}
            r={r}
            rows={rowsOf(r)}
            pc={pc}
            deviceType={deviceType}
          />
        ))}
      </div>
    </div>
  );
}

function ItemTiles({
  rows,
  pc,
  past,
  partial,
  edit,
}: {
  rows: TableRow[];
  pc: boolean;
  past: boolean;
  partial: boolean;
  edit: SizeEdit | null;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className={C.title}>{past ? "품목" : "받을 품목"}</span>
      {groupItems(rows).map(([g, list]) => (
        <div
          key={g}
          className={cx(
            "flex gap-x-3 gap-y-1.5",
            pc ? "items-start" : "flex-col",
          )}>
          <span
            className={cx(
              "shrink-0 font-semibold text-slate-500",
              pc && "flex h-[3.3em] w-[3.5em] items-center",
            )}>
            {ITEM_GROUP_NAME[g]}
          </span>
          <div className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fill,minmax(17em,1fr))] gap-2">
            {list.map((d) => {
              const noSize = d["SIZE_CODE"] === "NONE" || !d["SIZE_NAME"];
              const qty = partial
                ? `${d["PROCESS_QTY"] ?? 0} / ${d["APPLY_QTY"] ?? 0}개 받음`
                : `${d["APPLY_QTY"]}개`;
              const sizeEdit =
                !!edit && edit!.size[d["ITEM_CODE"]] !== undefined;
              return (
                <div key={d["ITEM_CODE"]} className={C.tile}>
                  {sizeEdit ? (
                    <span className="mainInput h-[2.4em] w-[6.5em] shrink-0">
                      <CommonDropDown
                        id={`size${d["ITEM_CODE"]}`}
                        data={edit!.rowsOf(d["ITEM_CODE"])}
                        header={SIZE_HEADER}
                        dropHeight="12rem"
                        inputKey={codeKey(edit!.size[d["ITEM_CODE"]])}
                        onClick={(v) =>
                          v?.["CODE_CODE"] &&
                          edit!.setSize((p) => ({
                            ...p,
                            [d["ITEM_CODE"]]: v["CODE_CODE"],
                          }))
                        }
                      />
                    </span>
                  ) : (
                    <span
                      className={cx(
                        C.sizeBox,
                        noSize ? "text-slate-400" : "text-slate-900",
                      )}>
                      {noSize ? "FREE" : d["SIZE_NAME"]}
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    <span
                      className="truncate text-[1.1em] text-slate-800"
                      title={d["ITEM_NAME"]}>
                      {d["ITEM_NAME"]}
                    </span>
                    <span className="ml-auto shrink-0 pl-1 text-[1.1em] font-bold tabular-nums text-blue-600">
                      {qty}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

const PAST_GRID =
  "grid grid-cols-[3.5rem_minmax(0,1.2fr)_minmax(0,1.5fr)_8rem_6rem_4.5rem] items-center gap-3";

function ApplyPastRow({
  r,
  rows,
  pc,
  deviceType,
}: {
  r: TableRow;
  rows: TableRow[];
  pc: boolean;
  deviceType: DeviceType;
}) {
  const btn = (
    <Btn
      txt="상세"
      type="NONE"
      deviceType={deviceType}
      onClick={() => viewClick(r)}
    />
  );
  return pc ? (
    <div className={cx(PAST_GRID, C.rowLine, "py-2.5")}>
      <span className={C.sub}>{r["APPLY_TYPE_NAME"]}</span>
      <span className={titleCls(r)}>{listTitle(r, rows)}</span>
      <span
        className="truncate text-slate-600"
        title={rows.map((d) => d["ITEM_NAME"]).join(", ")}>
        {itemTitle(rows)}
      </span>
      <span className={C.rowSub}>{whenLine(r)}</span>
      <span className="flex">{statusPill(r)}</span>
      <span className="flex justify-end">{btn}</span>
    </div>
  ) : (
    <div className={cx("flex items-center gap-3 py-3", C.rowLine)}>
      <span className={C.rowText}>
        <span className={titleCls(r)}>{listTitle(r, rows)}</span>
        <span className={C.rowSub}>
          {itemTitle(rows)} · {whenLine(r)}
        </span>
      </span>
      {statusPill(r)}
      {btn}
    </div>
  );
}

function listTitle(r: TableRow, rows: TableRow[]) {
  const type = r["APPLY_TYPE_NAME"];
  if (r["APPLY_TYPE"] === "REPLACE") {
    const reason = r["REPLACE_REASON_NAME"] || "";
    return reason ? `${type} · ${reason}` : type;
  }
  if (r["APPLY_TYPE"] === "REGULAR" && r["ISSUE_BASE_YEAR"] && r["SEASON_NAME"])
    return `${r["ISSUE_BASE_YEAR"]}년 ${r["SEASON_NAME"]} ${type}`;
  return rows.length ? `${type} 지급 ${rows.length}종` : type;
}

export function ApplyListRow({
  r,
  rows,
  on,
  onSel,
}: {
  r: TableRow;
  rows: TableRow[];
  on: boolean;
  onSel: (r: TableRow) => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={on}
      onClick={() => onSel(r)}
      className={cx(
        "flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left transition-colors focus-visible:ring-inset",
        FOCUS,
        on
          ? "bg-blue-50/60 shadow-[inset_3px_0_0_#2563eb]"
          : "hover:bg-slate-50",
      )}>
      <span
        className={cx(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[0.9em] font-semibold",
          on
            ? "bg-white text-blue-700 ring-1 ring-inset ring-blue-200"
            : "bg-slate-100 text-slate-600",
        )}>
        {r["APPLY_TYPE_NAME"]}
      </span>
      <span className={C.rowText}>
        <span className={titleCls(r)}>{listTitle(r, rows)}</span>
        <span className={C.rowSub}>{whenLine(r)}</span>
      </span>
      {statusPill(r)}
    </button>
  );
}

export type SizeEdit = {
  sid: string;
  size: Record<string, string>;
  setSize: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  rowsOf: (itemCode: string) => TableRow[];
};
export type DetailAct = {
  sizeEdit: (r: TableRow) => void;
  sizeSave: (r: TableRow) => void;
  editCancel: () => void;
  cancel: (r: TableRow) => void;
  agree: (r: TableRow) => void;
  pickup: (r: TableRow) => void;
};

export function ApplyDetail({
  r,
  rows,
  pc,
  deviceType,
  edit,
  act,
}: {
  r: TableRow;
  rows: TableRow[];
  pc: boolean;
  deviceType: DeviceType;
  edit: SizeEdit;
  act: DetailAct;
}) {
  const v = applyView(r);
  const editing = edit.sid === String(r["GEAR_APPLY_SID"]);
  const { past, left, needPick } = v;
  const partial = v.status === "PARTIAL";
  const reason = r["REPLACE_REASON_NAME"] || "";
  const pickBtn =
    r["NEED_PICKUP_YN"] === "Y"
      ? { txt: "방문 예약", type: "SAVE" as const }
      : r["CHANGE_VISIT_YN"] === "Y"
        ? { txt: "예약 변경", type: "NONE" as const }
        : null;

  const totalQty = rows.reduce((n, d) => n + Number(d["APPLY_QTY"] || 0), 0);

  const btns = editing ? (
    <>
      <Btn
        txt="취소"
        type="CLOSE"
        deviceType={deviceType}
        onClick={act.editCancel}
      />
      <Btn
        txt="저장"
        type="SAVE"
        deviceType={deviceType}
        onClick={() => act.sizeSave(r)}
      />
    </>
  ) : (
    <>
      {r["CAN_CANCEL_YN"] === "Y" && (
        <Btn
          txt="신청 취소"
          type="DELETE"
          deviceType={deviceType}
          onClick={() => act.cancel(r)}
        />
      )}
      {r["AGREE_YN"] === "Y" && (
        <Btn
          txt="동의서"
          type="PRINT"
          deviceType={deviceType}
          onClick={() => act.agree(r)}
        />
      )}
      {r["CAN_SIZE_YN"] === "Y" && (
        <Btn
          txt="사이즈 변경"
          type="NONE"
          deviceType={deviceType}
          onClick={() => act.sizeEdit(r)}
        />
      )}
      {pickBtn && (
        <Btn
          txt={pickBtn.txt}
          type={pickBtn.type}
          deviceType={deviceType}
          onClick={() => act.pickup(r)}
        />
      )}
    </>
  );

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-5 p-5">
        <div
          className={cx(
            "flex gap-x-4 gap-y-2",
            pc ? "items-start justify-between" : "flex-col",
          )}>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate tabular-nums text-slate-400">
              {r["APPLY_TYPE_NAME"]} 신청 · {r["APPLY_NO"]}
              {r["PAYDAY_YN"] === "Y" &&
                ` · ${r["ISSUE_BASE_YEAR"]}년 ${r["SEASON_NAME"]}`}
              {reason && ` · 사유 ${reason}`}
            </span>
            <span className="truncate text-[1.4em] font-bold text-slate-900">
              {itemTitle(rows)}
            </span>
          </div>
          {history(r)}
        </div>

        <div
          className={cx(
            "grid rounded-lg bg-slate-50 divide-slate-200",
            pc ? "grid-cols-3 divide-x" : "divide-y",
          )}>
          <SumCell label={v.whenLabel}>
            <span className="flex flex-wrap items-center justify-center gap-2">
              <span
                className={cx(
                  C.bigNum,
                  needPick ? "text-blue-600" : "text-slate-900",
                )}>
                {v.whenText}
              </span>
              {!past && left && (
                <span
                  className={cx(
                    "rounded px-1.5 py-px text-[0.9em] font-bold tabular-nums",
                    left === "오늘"
                      ? "bg-rose-50 text-rose-600"
                      : "bg-blue-50 text-blue-600",
                  )}>
                  {left}
                </span>
              )}
            </span>
          </SumCell>
          <SumCell label={past ? "품목" : "받을 품목"}>
            <span className={cx(C.bigNum, "text-slate-900")}>
              {rows.length}종 /{" "}
              <span className="text-blue-600">{totalQty}개</span>
            </span>
          </SumCell>
          <SumCell label={v.side.label}>
            <span
              className={cx(
                "tabular-nums",
                v.canChange ? cx(C.bigNum, "text-slate-900") : "text-slate-600",
              )}>
              {v.side.text}
            </span>
          </SumCell>
        </div>

        <ItemTiles
          rows={rows}
          pc={pc}
          past={past}
          partial={partial}
          edit={editing ? edit : null}
        />
      </div>

      {!past && (
        <div className="flex flex-wrap justify-end gap-1.5 border-t border-slate-100 px-5 py-3 empty:hidden">
          {btns}
        </div>
      )}
    </div>
  );
}

const whenLine = (r: TableRow) => applyView(r).when;

function statusPill(r: TableRow) {
  const { pill } = applyView(r);
  return <span className={cx(C.pill, pill.color)}>{pill.txt}</span>;
}

function history(r: TableRow) {
  const { status: s, past, payDay: dl } = applyView(r);
  const steps: { label: string; sub?: string }[] = [
    { label: "신청", sub: formatDate(r["APPLY_TIME"]) },
  ];
  if (past) {
    steps.push(
      s === "CANCEL"
        ? { label: cancelStatusName(r) }
        : s === "NOSHOW"
          ? { label: r["APPLY_STATUS_NAME"], sub: visitText(r) }
          : {
              label: r["APPLY_STATUS_NAME"],
              sub: formatDate(r["COMPLETE_TIME"]),
            },
    );
  } else {
    if (r["PAYDAY_YN"] !== "Y")
      steps.push({
        label: "방문 예약",
        sub: r["VISIT_DATE"] ? visitText(r) : "예약 전",
      });
    steps.push({
      label:
        s === "PARTIAL"
          ? "부분 지급"
          : r["CHECKING_YN"] === "Y"
            ? "확인 중"
            : "지급",
      sub: dl ? dayText(dl) : "",
    });
  }
  const last = steps.length - 1;
  const cur =
    past ||
    r["PAYDAY_YN"] === "Y" ||
    r["CHECKING_YN"] === "Y" ||
    s === "PARTIAL"
      ? last
      : 1;
  const doneBg = past && s !== "ISSUED" ? "bg-slate-400" : "bg-slate-800";
  const done = (i: number) => (past ? i <= cur : i < cur);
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
            ) : i === cur ? (
              <span className="flex h-4 w-4 items-center justify-center">
                <span className="h-3 w-3 rounded-full bg-blue-600 ring-4 ring-blue-100" />
              </span>
            ) : (
              <span className="h-4 w-4 rounded-full ring-2 ring-inset ring-slate-200" />
            )}
            {st.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
