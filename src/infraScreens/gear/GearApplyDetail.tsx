import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { DeviceType, TableHeaderType, TableRow } from "../../Util/Type";
import { CommonDropDown } from "../../comp/DropDown";
import { BtnCust } from "../../comp/Btn";
import { StepBar } from "../../comp/Bar";
import {
  FONT,
  groupItems,
  cx,
  codeKey,
  formatDate,
  cancelStatusName,
  itemTitle,
  visitText,
  dayText,
  applyView,
  C,
} from "./GearUtil";

const SIZE_W = `calc(6.5 * ${FONT})`;
const SIZE_HEADER: TableHeaderType[] = [
  { key: "CODE_NAME", value: "", w: SIZE_W },
];

export type SizeEdit = {
  sid: string;
  size: Record<string, string>;
  setSize: Dispatch<SetStateAction<Record<string, string>>>;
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

/* ===== 신청 상세 ===== */

export default function GearApplyDetail({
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
  const { past, left, today, needPick } = v;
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
      <BtnCust
        txt="취소"
        type="CLOSE"
        deviceType={deviceType}
        onClick={act.editCancel}
      />
      <BtnCust
        txt="저장"
        type="SAVE"
        deviceType={deviceType}
        onClick={() => act.sizeSave(r)}
      />
    </>
  ) : (
    <>
      {r["CAN_CANCEL_YN"] === "Y" && (
        <BtnCust
          txt="신청 취소"
          type="DELETE"
          deviceType={deviceType}
          onClick={() => act.cancel(r)}
        />
      )}
      {r["AGREE_YN"] === "Y" && (
        <BtnCust
          txt="동의서"
          type="PRINT"
          deviceType={deviceType}
          onClick={() => act.agree(r)}
        />
      )}
      {r["CAN_SIZE_YN"] === "Y" && (
        <BtnCust
          txt="사이즈 변경"
          type="NONE"
          deviceType={deviceType}
          onClick={() => act.sizeEdit(r)}
        />
      )}
      {pickBtn && (
        <BtnCust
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
          <SummaryCell label={v.whenLabel}>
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
                    today
                      ? "bg-rose-50 text-rose-600"
                      : "bg-blue-50 text-blue-600",
                  )}>
                  {left}
                </span>
              )}
            </span>
          </SummaryCell>
          <SummaryCell label={past ? "품목" : "받을 품목"}>
            <span className={cx(C.bigNum, "text-slate-900")}>
              {rows.length}종 /{" "}
              <span className="text-blue-600">{totalQty}개</span>
            </span>
          </SummaryCell>
          <SummaryCell label={v.side.label}>
            <span
              className={cx(
                "tabular-nums",
                v.canChange ? cx(C.bigNum, "text-slate-900") : "text-slate-600",
              )}>
              {v.side.text}
            </span>
          </SummaryCell>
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

function SummaryCell({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 px-4 py-3 text-center">
      <span className="text-slate-500">{label}</span>
      {children}
    </div>
  );
}

/* ===== 받을 품목 ===== */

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
            {g}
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
                <div
                  key={d["ITEM_CODE"]}
                  className="flex min-w-0 items-center gap-2.5 rounded-lg bg-slate-50 px-2 py-1.5">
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
                        "flex h-[2.4em] w-[6.5em] shrink-0 items-center justify-center truncate rounded-md bg-white px-1.5 font-bold tabular-nums ring-1 ring-inset ring-slate-200",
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

/* ===== 진행 단계 ===== */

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
  return <StepBar steps={steps} cur={cur} finished={past} doneBg={doneBg} />;
}
