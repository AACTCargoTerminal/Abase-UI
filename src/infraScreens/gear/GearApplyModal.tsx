import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../../slices/store";
import type { ModalComp, TableRow } from "../../Util/Type";
import { CommonDropDown } from "../../comp/DropDown";
import { getApi, sendErr, sendLoading } from "../../Util/Util";
import { GearAgreeDoc } from "./GearAgreeDoc";
import {
  formatDate,
  pickupDayRows,
  pickupLeadHour,
  pickupTimeRows,
  visitText,
  MODAL_BODY,
  applyLabel,
  codeKey,
  C,
  PICK_HEADER,
} from "./GearUtil";

export type GearModalMode = "PICKUP" | "AGREE";

export default function GearApplyModal({ param, pgmId, onClose, headerAction, outParam }: ModalComp) {
  const mode: GearModalMode = param?.["MODE"];
  if (mode === "PICKUP")
    return (
      <PickupBody r={param["ROW"]} pgmId={pgmId} headerAction={headerAction} onClose={onClose} outParam={outParam} />
    );
  if (mode === "AGREE") return <AgreeBody param={param} />;
  return null;
}

/* ===== 방문 예약 · 예약 변경 ===== */

function PickupBody({
  r,
  pgmId,
  headerAction,
  onClose,
  outParam,
}: Pick<ModalComp, "pgmId" | "headerAction" | "onClose" | "outParam"> & { r: TableRow }) {
  const changing = !!r["VISIT_DATE"];
  const [slots, setSlots] = useState<TableRow[]>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const days = useMemo(() => pickupDayRows(slots), [slots]);
  const times = useMemo(() => pickupTimeRows(slots, date), [slots, date]);
  const leadHour = pickupLeadHour(slots);

  useEffect(() => {
    searchSlots();
  }, [pgmId]);

  async function searchSlots() {
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_005`,
      pgmId: pgmId,
    });
    const list = (res.ok && res.data?.[0]) || [];
    const old = formatDate(r["VISIT_DATE"]).replace(/\D/g, "");
    const d = list.some((s) => s["VISIT_DATE"] === old) ? old : list[0]?.["VISIT_DATE"] || "";
    const ts = pickupTimeRows(list, d);
    setSlots(list);
    setDate(d);
    setTime(ts.some((t) => t["CODE_CODE"] === r["VISIT_TIME"]) ? r["VISIT_TIME"] : ts[0]?.["CODE_CODE"] || "");
  }

  useEffect(() => {
    if (headerAction?.type === "저장") saveClick();
  }, [headerAction?.type]);

  function pickDay(d: string) {
    const ts = pickupTimeRows(slots, d);
    setDate(d);
    setTime((p) => (ts.some((t) => t["CODE_CODE"] === p) ? p : ts[0]?.["CODE_CODE"] || ""));
  }

  async function saveClick() {
    if (!date || !time) {
      sendErr("방문 일시를 선택하세요.");
      return;
    }
    const tmp = new Map<string, any>();
    tmp.set("gearApplySid", r["GEAR_APPLY_SID"]);
    tmp.set("pickupDate", date);
    tmp.set("pickupTime", time);
    sendLoading(true);
    const res = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearApplyM010_011`,
      params: tmp,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (res.ok) {
      onClose();
      outParam?.({ SAVE: true });
    }
  }

  return (
    <div className={MODAL_BODY}>
      <span className={C.title}>{changing ? "방문 예약을 변경하시겠습니까?" : "방문 일시를 선택하세요."}</span>
      <span className={C.sub}>{applyLabel(r)}</span>
      <div className="flex flex-col gap-2 rounded-lg bg-slate-50 p-3">
        <div className="mainInput w-full">
          <CommonDropDown
            id="pickupDate"
            title="방문일"
            check={true}
            labelW="calc(100% - 11rem)"
            data={days}
            header={PICK_HEADER}
            dropHeight="12rem"
            inputKey={codeKey(date)}
            onClick={(v) => pickDay(v?.["CODE_CODE"] || "")}
          />
        </div>
        <div className="mainInput w-full">
          <CommonDropDown
            id="pickupTime"
            title="방문시간"
            check={true}
            labelW="calc(100% - 11rem)"
            data={times}
            header={PICK_HEADER}
            dropHeight="12rem"
            inputKey={codeKey(time)}
            onClick={(v) => setTime(v?.["CODE_CODE"] || "")}
          />
        </div>
      </div>
      <span className={C.note}>
        {changing && `지금 예약 ${visitText(r)} · `}방문 {leadHour}시간 전까지 변경할 수 있습니다.
      </span>
    </div>
  );
}

/* ===== 동의서 ===== */

function AgreeBody({ param }: { param: TableRow }) {
  const user = useSelector((state: RootState) => state.user.userInfo);
  const sizes: Record<string, string> = param["SIZES"] || {};
  return (
    <div className={MODAL_BODY}>
      <span className={C.sub}>{param["LABEL"]}</span>
      <GearAgreeDoc user={user} date={param["DATE"]} sizeOf={(code) => sizes[code] || ""} />
    </div>
  );
}
