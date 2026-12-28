import { useEffect, useMemo, useState } from "react";
import type {
  DeviceType,
  ModalComp,
  TableHeaderType,
  TableRow,
} from "../../Util/Type";
import { getApi, getInt, sendErr, sendLoading } from "../../Util/Util";
import { ModalCust2 } from "../../comp/Common";
import { BtnCust } from "../../comp/Btn";
import { CommonDropDown } from "../../comp/DropDown";
import { CommonInput } from "../../comp/Input";
import { ListBox } from "../../comp/List";
import { NoticeBox } from "../../comp/Box";
import {
  cx,
  codeKey,
  MODAL_BODY,
  pickupDayRows,
  pickupTimeRows,
  sizeNameOf,
  totalText,
  visitText,
  C,
} from "./GearUtil";

const LABEL_W = "4.75rem";
const PICK_HEADER: TableHeaderType[] = [
  { key: "CODE_NAME", value: "", w: "12rem" },
];
const ITEM_GRID =
  "grid grid-cols-[minmax(0,1fr)_5rem_4rem_5rem_5rem_4rem] items-center gap-3 px-4";

/* ===== 퇴사 반납 예약 ===== */

export default function GearReturnInsert({
  param,
  pgmId,
  headerAction,
  onClose,
  outParam,
}: ModalComp) {
  const targets: TableRow[] = param["TARGETS"] || [];
  const itemSizes: TableRow[] = param["ITEM_SIZES"] || [];
  const [userId, setUserId] = useState<string>(targets[0]?.["CODE_CODE"] || "");
  const [info, setInfo] = useState<TableRow | null>(null);
  const [items, setItems] = useState<TableRow[]>([]);
  const [slots, setSlots] = useState<TableRow[]>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [cancelRow, setCancelRow] = useState<TableRow | null>(null);

  const reserved = info?.["RETURN_STATUS"] === "APPLY";
  const days = useMemo(() => pickupDayRows(slots), [slots]);
  const times = useMemo(() => pickupTimeRows(slots, date), [slots, date]);

  useEffect(() => {
    if (!days.some((d) => d["CODE_CODE"] === date))
      setDate(days[0]?.["CODE_CODE"] || "");
  }, [days]);
  useEffect(() => {
    if (!times.some((t) => t["CODE_CODE"] === time))
      setTime(times[0]?.["CODE_CODE"] || "");
  }, [times]);

  useEffect(() => {
    if (headerAction?.type === "반납 예약") saveClick();
  }, [headerAction?.type]);

  /* ===== 조회 ===== */

  useEffect(() => {
    searchSlots();
  }, []);

  useEffect(() => {
    searchTarget();
  }, [userId]);

  async function searchSlots() {
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_005`,
      pgmId: pgmId,
    });
    setSlots((res.ok && res.data?.[0]) || []);
  }

  async function searchTarget() {
    setInfo(null);
    setItems([]);
    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearDeductM010_001?targetUserId=${encodeURIComponent(userId)}`,
      pgmId: pgmId,
    });
    sendLoading(false);
    setInfo((res.ok && res.data?.[0]?.[0]) || null);
    setItems(
      ((res.ok && res.data?.[1]) || []).map((r) => ({
        ...r,
        RETURN_QTY: Number(r["RECEIVED_QTY"] || 0),
        TAG_QTY: 0,
      })),
    );
  }

  function changeQty(idx: number, key: "RETURN_QTY" | "TAG_QTY", v: string) {
    setItems((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const max = Number(
          r[key === "RETURN_QTY" ? "RECEIVED_QTY" : "RETURN_QTY"] || 0,
        );
        const qty = Math.min(max, Math.max(0, Math.floor(getInt(v))));
        const next = { ...r, [key]: qty } as TableRow;
        if (v !== String(qty)) next[`${key}_SEQ`] = (r[`${key}_SEQ`] || 0) + 1;
        next["TAG_QTY"] = Math.min(next["TAG_QTY"], next["RETURN_QTY"]);
        return next;
      }),
    );
  }

  /* ===== 저장 ===== */

  async function saveClick() {
    if (!info) {
      sendErr("반납할 사람을 선택하세요.");
      return;
    }
    if (reserved) {
      sendErr("이미 반납 예약이 있습니다.");
      return;
    }
    if (!items.some((r) => r["RETURN_QTY"] > 0)) {
      sendErr("반납할 수량을 입력하세요.");
      return;
    }
    if (!date || !time) {
      sendErr("방문 일시를 선택하세요.");
      return;
    }
    const tmp = new Map<string, any>();
    tmp.set("targetUserId", userId);
    tmp.set("visitDate", date);
    tmp.set("visitTime", time);
    tmp.set(
      "itemArray",
      items.map((r) => ({
        itemCode: r["ITEM_CODE"],
        sizeCode: r["SIZE_CODE"],
        returnQty: r["RETURN_QTY"],
        tagQty: r["TAG_QTY"],
      })),
    );
    sendLoading(true);
    const res = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearDeductM010_010`,
      params: tmp,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (res.ok) {
      onClose();
      outParam?.({ RETURN: true });
    }
  }

  /* ===== 화면 ===== */

  return (
    <div className={MODAL_BODY}>
      <div className={cx(C.box, "flex flex-col gap-3 bg-slate-50")}>
        <span className={C.title}>반납 정보</span>
        <div className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-3">
          <div className="mainInput">
            <CommonDropDown
              id="returnTarget"
              title="반납자"
              check={true}
              labelW={LABEL_W}
              data={targets}
              header={PICK_HEADER}
              dropHeight="12rem"
              inputKey={codeKey(userId)}
              onClick={(v) => v?.["CODE_CODE"] && setUserId(v["CODE_CODE"])}
            />
          </div>
          {info && !reserved && (
            <>
              <div className="mainInput">
                <CommonDropDown
                  id="returnDate"
                  title="방문일"
                  check={true}
                  labelW={LABEL_W}
                  data={days}
                  header={PICK_HEADER}
                  dropHeight="12rem"
                  inputKey={codeKey(date)}
                  onClick={(v) => setDate(v?.["CODE_CODE"] || "")}
                />
              </div>
              <div className="mainInput">
                <CommonDropDown
                  id="returnTime"
                  title="방문시간"
                  check={true}
                  labelW={LABEL_W}
                  data={times}
                  header={PICK_HEADER}
                  dropHeight="12rem"
                  inputKey={codeKey(time)}
                  onClick={(v) => setTime(v?.["CODE_CODE"] || "")}
                />
              </div>
            </>
          )}
        </div>
        <span className={C.note}>
          입사 후 정해진 기간 안에 퇴사하는 경우에만 예약합니다. 사이즈가 안
          맞으면 교체 신청을 이용하세요.
        </span>
      </div>

      {info && reserved && (
        <NoticeBox
          color="blue"
          right={
            <BtnCust
              txt="예약 취소"
              type="DELETE"
              deviceType={param["DEVICE_TYPE"]}
              onClick={() => setCancelRow(info)}
            />
          }>
          반납 예약 중 · {visitText(info)}
        </NoticeBox>
      )}

      {info && !reserved && (
        <div className={cx(C.box, "bg-white")}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className={C.title}>받은 품목</span>
            <span className={C.sub}>실제로 가져올 수량을 입력하세요</span>
          </div>
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <div className="min-w-[32rem]">
              <div
                className={cx(
                  ITEM_GRID,
                  "h-[2rem] border-b border-slate-200 bg-slate-50 font-semibold text-slate-500",
                )}>
                <span>품목</span>
                <span>사이즈</span>
                <span>받음</span>
                <span>반납</span>
                <span>택 있음</span>
                <span>미반납</span>
              </div>
              {items.map((r, i) => {
                const left = r["RECEIVED_QTY"] - r["RETURN_QTY"];
                return (
                  <div
                    key={`${r["ITEM_CODE"]}_${r["SIZE_CODE"]}`}
                    className={cx(
                      ITEM_GRID,
                      "h-[2.5rem] border-b border-slate-100 last:border-b-0",
                    )}>
                    <span className="truncate text-slate-800">
                      {r["ITEM_NAME"]}
                    </span>
                    <span>
                      {r["SIZE_CODE"] === "NONE"
                        ? "-"
                        : sizeNameOf(itemSizes, r["ITEM_CODE"], r["SIZE_CODE"])}
                    </span>
                    <span className="tabular-nums">{r["RECEIVED_QTY"]}개</span>
                    <div className="mainInput h-full py-1">
                      <CommonInput
                        key={r["RETURN_QTY_SEQ"] || 0}
                        id={`returnQty${i}`}
                        value={String(r["RETURN_QTY"])}
                        onChange={(v) => changeQty(i, "RETURN_QTY", v)}
                      />
                    </div>
                    <div className="mainInput h-full py-1">
                      <CommonInput
                        key={r["TAG_QTY_SEQ"] || 0}
                        id={`tagQty${i}`}
                        value={String(r["TAG_QTY"])}
                        onChange={(v) => changeQty(i, "TAG_QTY", v)}
                      />
                    </div>
                    <span
                      className={cx(
                        "tabular-nums",
                        left > 0
                          ? "font-semibold text-rose-600"
                          : "text-slate-400",
                      )}>
                      {left}개
                    </span>
                  </div>
                );
              })}
              {items.length === 0 && (
                <div className="flex h-10 items-center justify-center text-slate-400">
                  반납할 품목이 없습니다.
                </div>
              )}
            </div>
          </div>
          <div className={cx(C.note, "mt-2")}>
            택 있음은 반납 수량 중 택이 그대로 붙어 있는 수량입니다. 최종 수량은
            방문했을 때 담당자가 확인합니다.
          </div>
        </div>
      )}

      <GearReturnCancelModal
        r={cancelRow}
        rows={items}
        itemSizes={itemSizes}
        pgmId={pgmId}
        deviceType={param["DEVICE_TYPE"]}
        onClose={() => setCancelRow(null)}
        onSaved={() => {
          outParam?.({ RETURN: true });
          searchTarget();
        }}
      />
    </div>
  );
}

/* ===== 반납 예약 취소 ===== */

export function GearReturnCancelModal({
  r,
  rows,
  itemSizes,
  pgmId,
  deviceType,
  onClose,
  onSaved,
}: {
  r: TableRow | null;
  rows: TableRow[];
  itemSizes: TableRow[];
  pgmId: string;
  deviceType: DeviceType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const list = rows.filter((d) => d["RESERVE_QTY"] > 0);

  async function cancelSave() {
    if (!r) return;
    const tmp = new Map<string, any>();
    tmp.set("gearApplySid", r["RETURN_APPLY_SID"]);
    tmp.set("reason", "예약 취소");
    sendLoading(true);
    const res = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearDeductM010_012`,
      params: tmp,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (res.ok) {
      onClose();
      onSaved();
    }
  }

  return (
    <ModalCust2
      open={!!r}
      title="반납 예약 취소"
      btn="예약 취소"
      btnType="DELETE"
      ask="반납 예약을 취소하시겠습니까?"
      sub={
        r &&
        [
          "퇴사 반납 건",
          r["APPLY_NO"],
          list.length > 0 && totalText(list, "RESERVE_QTY"),
        ]
          .filter(Boolean)
          .join(" · ")
      }
      deviceType={deviceType}
      onOk={() => cancelSave()}
      onClose={onClose}>
      {r && (
        <>
          {list.length > 0 && (
            <ListBox
              scroll
              rows={list.map((d) => ({
                label: d["ITEM_NAME"],
                value: (
                  <>
                    {d["SIZE_CODE"] !== "NONE" && (
                      <b className="text-slate-900">
                        {sizeNameOf(itemSizes, d["ITEM_CODE"], d["SIZE_CODE"])}
                      </b>
                    )}
                    <span className="tabular-nums text-slate-400">
                      ×{d["RESERVE_QTY"]}
                    </span>
                  </>
                ),
              }))}
            />
          )}
          <span className={C.sub}>
            방문 예약 {visitText(r)} 도 같이 취소됩니다.
          </span>
        </>
      )}
    </ModalCust2>
  );
}
