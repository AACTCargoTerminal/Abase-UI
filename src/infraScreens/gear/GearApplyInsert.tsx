import { useEffect, useMemo, useState } from "react";
import type { ModalComp, TableHeaderType, TableRow } from "../../Util/Type";
import { getApi, getClass, getInt, openModal, sendErr, sendLoading } from "../../Util/Util";
import { CommonDropDown } from "../../comp/DropDown";
import { CommonChk, CommonInput } from "../../comp/Input";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import type { RootState } from "../../slices/store";
import { ToggleBtn } from "../../comp/Common";
import { Btn } from "../../comp/Btn";
import { commonHeader2 } from "../../Util/Header";
import { GearAgreeDoc, GearConfirm, GearDatePicker, GearInfo, GearSection } from "./GearComp";
import {
  checkPickup,
  gcodeNames,
  REPLACE_REASON_ROWS,
  pickupTimeRows,
  pickupMaxDate,
  formatDate,
  formatTime,
  normalizeGearRows,
  isPaydayApply,
  cancelStatusName,
  regularPayDate,
  replaceReasonName,
  seasonName,
  toNameMap,
  type GearNames,
} from "./GearUtil";

//방문일 · 방문시간 칸 폭
const PICKUP_DATE_W = "19rem";

const PICKUP_TIME_W = "19rem";

//날짜 칸

//APPLY M010 피복 신청 / 신청 상세
//사이즈 드롭다운 폭 = 사이즈 칸 폭
const SIZE_HEADER: TableHeaderType[] = [{ key: "CODE_NAME", value: "", w: "8rem" }];

export default function GearApplyInsert({ pgmId, param, onClose, headerAction, closeParam }: ModalComp) {
  const viewSid = param?.["gearApplySid"] || 0;

  const [names, setNames] = useState<GearNames>({});
  const [sizeAll, setSizeAll] = useState<TableRow[]>([]);
  const [seasonRows, setSeasonRows] = useState<TableRow[]>([]); //회차 (GRSEA)
  const [typeRows, setTypeRows] = useState<TableRow[]>([]); //_004 신청 가능 유형
  const [typeIdx, setTypeIdx] = useState(0);
  const [items, setItems] = useState<TableRow[]>([]); //_001
  const [replaceReason, setReplaceReason] = useState("");
  const [seasonTab, setSeasonTab] = useState(""); //교체 회차 칩 ("" = 전체)
  const [detail, setDetail] = useState<TableRow[]>([]); //_003
  const [pickupDate, setPickupDate] = useState(dayjs().add(1, "day").format("YYYYMMDD"));
  const [pickupTime, setPickupTime] = useState("0930");
  const [agreeOpen, setAgreeOpen] = useState(false); //최초 신청 동의서 확인
  const user = useSelector((state: RootState) => state.user.userInfo);

  const typeRow = typeRows[typeIdx] || {};
  const isReplace = typeRow["APPLY_TYPE"] === "REPLACE";
  const needSign = typeRow["APPLY_TYPE"] === "INITIAL" && typeRow["SIGN_FLAG"] === "N";
  //방문 예약 필요 여부 (정기 · 정기 기간 신규는 지급일에 받음)
  const needPickup = typeRow["VISIT_TYPE"] ? typeRow["VISIT_TYPE"] !== "PAYDAY" : typeRow["APPLY_TYPE"] !== "REGULAR";
  const pickupTimes = useMemo(() => pickupTimeRows(pickupDate), [pickupDate]);

  //교체 회차 칩 (2개 이상일 때만)
  const replaceSeasons = useMemo(() => {
    if (!isReplace) return [];
    const has = new Set<string>();
    items.forEach((r) =>
      String(r["SEASON_CODES"] || "")
        .split(",")
        .forEach((c) => c && c !== "ALL" && has.add(c)),
    );
    const order = seasonRows.map((s) => s["CODE_CODE"]);
    const list = [...has].sort((a, b) => {
      const x = order.indexOf(a);
      const y = order.indexOf(b);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
    });
    return list.length > 1 ? list : [];
  }, [isReplace, items, seasonRows]);
  //모든 회차에 있는 품목 = 공통
  const COMMON = "__COMMON__";
  const seasonsOf = (r: TableRow) =>
    String(r["SEASON_CODES"] || "")
      .split(",")
      .filter(Boolean);
  const isCommon = (r: TableRow) => {
    const s = seasonsOf(r);
    return s.includes("ALL") || replaceSeasons.every((c) => s.includes(c));
  };
  const hasCommon = replaceSeasons.length > 0 && items.some(isCommon);
  const matchTab = (r: TableRow, tab: string) =>
    !tab || (tab === COMMON ? isCommon(r) : !isCommon(r) && seasonsOf(r).includes(tab));
  const inSeason = (r: TableRow) => matchTab(r, seasonTab);
  const checkedCount = items.filter((r) => r["CHK"]).length;

  //지난 날짜 막기
  const [dateKey, setDateKey] = useState(0);
  function pickDate(v: string) {
    if (v < dayjs().format("YYYYMMDD")) {
      sendErr("지난 날짜는 선택할 수 없습니다.");
      setDateKey((k) => k + 1);
      return;
    }
    setPickupDate(v);
  }

  //안 되는 시간이면 첫 가능 시간으로
  useEffect(() => {
    if (!pickupTimes.some((t) => t["CODE_CODE"] === pickupTime)) setPickupTime(pickupTimes[0]?.["CODE_CODE"] || "");
  }, [pickupTimes]);

  useEffect(() => {
    Promise.all([getClass("GRSEA", pgmId), getClass("GRITM", pgmId), getClass("GRSIZ", pgmId)]).then(
      ([season, item, size]) => {
        setNames({
          season: toNameMap(season),
          item: toNameMap(item),
          size: toNameMap(size),
          ...gcodeNames(),
        });
        setSizeAll(size);
        setSeasonRows(season);
      },
    );
    if (viewSid) {
      searchDetail();
    } else {
      searchType();
    }
  }, []);

  useEffect(() => {
    if (headerAction?.type === "저장") {
      saveClick();
    }
  }, [headerAction?.type]);

  useEffect(() => {
    if (viewSid || typeRow["AVAILABLE_FLAG"] !== "Y") {
      setItems([]);
      return;
    }
    searchItems();
  }, [typeRows, typeIdx]);

  async function searchDetail() {
    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_003?gearApplySid=${viewSid}`,
      pgmId: pgmId,
    });
    sendLoading(false);
    if (res.ok && res.data?.[0]) {
      setDetail(res.data[0]);
      return;
    }
    onClose();
  }

  //가능한 첫 유형 선택
  async function searchType() {
    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_004?issueSeasonCode=`,
      pgmId: pgmId,
    });
    sendLoading(false);
    if (res.ok && res.data?.[0]) {
      const rows = res.data[0];
      setTypeRows(rows);
      const idx = rows.findIndex((r) => r["AVAILABLE_FLAG"] === "Y");
      setTypeIdx(idx === -1 ? 0 : idx);
    }
  }

  //품목 + 내 사이즈
  async function searchItems() {
    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_001?applyType=${isReplace ? "REPLACE" : ""}&issueSeasonCode=`,
      pgmId: pgmId,
    });
    sendLoading(false);
    setSeasonTab("");
    setItems(
      res.ok && res.data?.[0]
        ? res.data[0].map((r) => ({
            ...r,
            SIZE_CODE: r["MY_SIZE_CODE"] || "",
            QTY: 1,
            CHK: !isReplace,
          }))
        : [],
    );
  }

  function changeItem(idx: number, key: string, value: any) {
    setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: value } : r)));
  }

  async function saveClick(agreed = false) {
    if (viewSid) return;
    if (typeRow["AVAILABLE_FLAG"] !== "Y") {
      sendErr(typeRow["REASON"] || "신청할 수 없습니다.");
      return;
    }
    if (needSign) {
      sendErr("서명을 등록하여 주세요.");
      return;
    }
    const sel = items.filter((r) => r["CHK"]);
    if (sel.length === 0) {
      sendErr("신청할 품목을 선택하세요.");
      return;
    }
    if (sel.some((r) => r["SIZE_TYPE"] && !r["SIZE_CODE"])) {
      sendErr("사이즈를 선택하지 않은 품목이 있습니다.");
      return;
    }
    if (isReplace) {
      if (!replaceReason) {
        sendErr("교체 사유를 선택하세요.");
        return;
      }
      if (sel.some((r) => r["QTY"] < 1 || r["QTY"] > (r["MAX_QTY"] || 1))) {
        sendErr("교체 수량은 1 ~ 부서 지급 기준 수량까지 가능합니다.");
        return;
      }
    }
    if (needPickup) {
      const msg = checkPickup(pickupDate, pickupTime);
      if (msg) {
        sendErr(msg);
        return;
      }
    }

    //최초는 동의서 확인 후 신청
    if (typeRow["APPLY_TYPE"] === "INITIAL" && !agreed) {
      setAgreeOpen(true);
      return;
    }

    const tmp = new Map<string, any>();
    tmp.set("applyType", isReplace ? "REPLACE" : "");
    tmp.set("issueSeasonCode", "");
    tmp.set("replaceReason", isReplace ? replaceReason : "");
    tmp.set(
      "itemArray",
      sel.map((r) => ({
        itemCode: r["ITEM_CODE"],
        sizeCode: r["SIZE_TYPE"] ? r["SIZE_CODE"] : "",
        ...(isReplace ? { qty: r["QTY"] } : {}),
      })),
    );

    sendLoading(true);
    const res = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearApplyM010_010`,
      params: tmp,
      pgmId: pgmId,
      sucFlag: true,
    });
    if (!res.ok) {
      sendLoading(false);
      return;
    }
    const sid = res.data?.["O_GEAR_APPLY_SID"] || res.data?.[0]?.["O_GEAR_APPLY_SID"] || 0;
    if (!needPickup) {
      sendLoading(false);
      closeParam?.({ SAVE: true });
      onClose();
      return;
    }

    //방문 예약 저장 (실패하면 목록에서 다시 열림)
    const pick = new Map<string, any>();
    pick.set("gearApplySid", sid);
    pick.set("pickupDate", pickupDate);
    pick.set("pickupTime", pickupTime);
    const res2 = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearApplyM010_011`,
      params: pick,
      pgmId: pgmId,
    });
    sendLoading(false);
    closeParam?.({ SAVE: true, PICKUP_SID: res2.ok ? 0 : sid });
    onClose();
  }

  const detailRows = useMemo(() => normalizeGearRows(detail, names), [detail, names]);

  //상세 보기
  if (viewSid) {
    const h = detailRows[0] || {};
    const type = h["APPLY_TYPE"];
    const status = h["APPLY_STATUS"];
    const payday = isPaydayApply(h); //정기 · 정기 기간 신규
    const pay = payday ? regularPayDate(seasonRows, h["ISSUE_BASE_YEAR"], h["ISSUE_SEASON_CODE"]) : null;
    const visit = h["VISIT_DATE"] ? `${formatDate(h["VISIT_DATE"])} ${formatTime(h["VISIT_TIME"])}` : "";
    const done = ["ISSUED", "CANCEL", "NOSHOW"].includes(status);
    const doneLabel = status === "ISSUED" ? "지급 완료일" : status === "CANCEL" ? "취소일" : "미방문 처리일";
    const dot =
      status === "ISSUED"
        ? "bg-emerald-500"
        : status === "PARTIAL"
          ? "bg-blue-500"
          : status === "APPLY"
            ? "bg-amber-400"
            : status === "NOSHOW"
              ? "bg-rose-400"
              : "bg-slate-300";

    //유형별 정보
    const facts: { label: string; value: string; strong?: boolean }[] = [];
    if (type === "REPLACE") {
      facts.push({ label: "교체 사유", value: replaceReasonName(h["REPLACE_REASON"], names) || "-", strong: true });
      facts.push({ label: "방문 예약", value: visit || "예약 안 함", strong: true });
    } else if (payday) {
      facts.push({ label: "지급 회차", value: `${h["ISSUE_BASE_YEAR"] || ""}년 ${h["SEASON_NAME"] || ""}` });
      facts.push({ label: "정기 지급일", value: pay ? pay.format("YYYY-MM-DD") : "-", strong: true });
    } else {
      facts.push({ label: "지급 회차", value: `${h["ISSUE_BASE_YEAR"] || ""}년 ${h["SEASON_NAME"] || ""}` });
      facts.push({ label: "방문 예약", value: visit || "예약 안 함", strong: true });
    }
    if (done && h["COMPLETE_TIME"]) facts.push({ label: doneLabel, value: formatDate(h["COMPLETE_TIME"]) });

    return (
      <div className="flex flex-col gap-3 px-[3%] py-[2%] text-[clamp(9px,0.65vw,13px)] text-slate-700">
        {/* 머리 */}
        <div className="flex items-center gap-2">
          <span className="rounded bg-blue-50 px-1.5 py-px font-bold text-blue-700 ring-1 ring-inset ring-blue-200">
            {h["APPLY_TYPE_NAME"] || ""}
          </span>
          <span className="text-[1.15em] font-bold text-slate-900">{h["APPLY_NO"]}</span>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 font-semibold ring-1 ring-inset ring-slate-200">
            <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
            {h["APPLY_STATUS"] === "CANCEL" ? cancelStatusName(h) : h["APPLY_STATUS_NAME"]}
          </span>
        </div>

        {/* 핵심 정보 */}
        <div
          className="grid overflow-hidden rounded-lg border border-slate-200 bg-white"
          style={{ gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))` }}
        >
          {facts.map((f, i) => (
            <div
              key={f.label}
              className={`flex flex-col gap-0.5 px-4 py-3 ${i > 0 ? "border-l border-slate-100" : ""}`}
            >
              <span className="text-[0.9em] text-slate-400">{f.label}</span>
              <span className={`truncate ${f.strong ? "font-bold text-slate-900" : "font-semibold text-slate-700"}`}>
                {f.value}
              </span>
            </div>
          ))}
        </div>

        {h["CANCEL_REASON"] && (
          <div className="rounded-lg bg-slate-50 px-4 py-2.5">
            <span className="mr-2 text-slate-400">취소 사유</span>
            <span className="text-slate-700">{h["CANCEL_REASON"]}</span>
          </div>
        )}

        {/* 품목 */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="font-bold text-slate-900">
              신청 품목 <span className="font-semibold text-slate-400">{detailRows.length}</span>
            </span>
            <span className="text-slate-400">
              받음 {detailRows.reduce((a, r) => a + Number(r["PROCESS_QTY"] || 0), 0)} / 신청{" "}
              {detailRows.reduce((a, r) => a + Number(r["APPLY_QTY"] || 0), 0)}
            </span>
          </div>
          <div className="max-h-[18rem] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
            {detailRows.map((r, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_6rem_6rem_5rem] items-center gap-3 px-4 py-2">
                <span className="truncate font-semibold text-slate-900">{r["ITEM_NAME"]}</span>
                <span className="text-slate-600">
                  {r["SIZE_CODE"] !== "NONE" && r["SIZE_NAME"] ? (
                    r["SIZE_NAME"]
                  ) : (
                    <span className="text-slate-300">-</span>
                  )}
                </span>
                <span className="text-slate-500">
                  {Number(r["PROCESS_QTY"] || 0)} / {Number(r["APPLY_QTY"] || 0)}개
                </span>
                <span className="text-slate-500">{r["DETAIL_STATUS_NAME"]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col py-[2%] px-[3%] gap-3 text-[clamp(8px,0.6vw,12px)]">
      <GearSection title="신청 유형" gray>
        <div className="flex flex-col gap-3">
          {typeRows.length > 0 && (
            <div className="h-[2.2rem]">
              <ToggleBtn
                idx={typeIdx}
                array={typeRows.map((r, i) => ({
                  key: String(i),
                  value: `${names.applyType?.[r["APPLY_TYPE"]] || r["APPLY_TYPE"]}${r["AVAILABLE_FLAG"] === "Y" ? "" : " (불가)"}`,
                }))}
                onClick={(v) => setTypeIdx(getInt(v))}
              />
            </div>
          )}
          {typeRow["AVAILABLE_FLAG"] === "N" && (
            <div className="rounded-md border border-rose-100 bg-rose-50/40 px-3 py-2 font-semibold text-rose-600">
              {typeRow["REASON"]}
            </div>
          )}
          {needSign && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-amber-100 bg-amber-50/40 px-3 py-2">
              <span className="font-semibold text-amber-700">
                신규 신청은 동의서 서명이 필요합니다. 서명 등록 후 다시 신청하세요.
              </span>
              <div className="mainInput w-[6rem]">
                <Btn
                  txt="서명 등록"
                  type="NONE"
                  onClick={() => {
                    onClose();
                    openModal({
                      array: [{ id: "USER_INFO", name: "사용자 정보", param: {} }],
                    });
                  }}
                />
              </div>
            </div>
          )}
          {typeRow["AVAILABLE_FLAG"] === "Y" && (
            <div className="grid grid-cols-2 gap-4">
              {/* 교체는 회차 없음 */}
              {!isReplace && (
                <GearInfo
                  label="지급 회차"
                  value={`${typeRow["ISSUE_BASE_YEAR"]}년 ${seasonName(typeRow["ISSUE_SEASON_CODE"], names)}`}
                />
              )}
              {isReplace && (
                <div className="mainInput" style={{ width: PICKUP_TIME_W }}>
                  <CommonDropDown
                    id="replaceReason"
                    title="교체 사유"
                    check={true}
                    labelW="6.75rem"
                    data={REPLACE_REASON_ROWS}
                    header={commonHeader2}
                    dropHeight="10rem"
                    inputKey={{
                      key: "CODE_CODE",
                      showKey: "0",
                      value: replaceReason,
                    }}
                    onClick={(v) => setReplaceReason(v?.["CODE_CODE"] || "")}
                  />
                </div>
              )}
            </div>
          )}
          {typeRow["AVAILABLE_FLAG"] === "Y" && needPickup && (
            <div className="flex flex-wrap gap-4">
              <div className="mainInput" style={{ width: PICKUP_DATE_W }}>
                <GearDatePicker
                  key={dateKey}
                  id="pickupDate"
                  title="방문일"
                  check={true}
                  labelW="6.5rem"
                  arrowNo={false}
                  value={pickupDate}
                  minDate={dayjs().format("YYYYMMDD")}
                  maxDate={pickupMaxDate()}
                  onChange={(v) => pickDate(v)}
                />
              </div>
              <div className="mainInput" style={{ width: PICKUP_TIME_W }}>
                <CommonDropDown
                  id="pickupTime"
                  title="방문시간"
                  check={true}
                  labelW="6.75rem"
                  data={pickupTimes}
                  header={commonHeader2}
                  dropHeight="12rem"
                  inputKey={{
                    key: "CODE_CODE",
                    showKey: "0",
                    value: pickupTime,
                  }}
                  onClick={(v) => setPickupTime(v?.["CODE_CODE"] || "")}
                />
              </div>
            </div>
          )}
        </div>
      </GearSection>

      {typeRow["AVAILABLE_FLAG"] === "Y" && (
        <GearSection
          title="신청 품목"
          right={
            <span className="text-gray-500">
              {isReplace
                ? `교체할 품목 체크 · 수량 입력${checkedCount > 0 ? ` (선택 ${checkedCount}개)` : ""}`
                : "사이즈 선택 (지난번 사이즈 미리 선택됨)"}
            </span>
          }
        >
          {replaceSeasons.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {["", ...replaceSeasons, ...(hasCommon ? [COMMON] : [])].map((c) => {
                const on = seasonTab === c;
                const n = items.filter((r) => r["CHK"] && matchTab(r, c)).length;
                return (
                  <button
                    key={c || "ALL_TAB"}
                    type="button"
                    onClick={() => setSeasonTab(c)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold ring-1 ring-inset transition ${
                      on
                        ? "bg-blue-600 text-white ring-blue-600"
                        : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {c === COMMON ? "공통" : c ? seasonName(c, names) : "전체"}
                    {n > 0 && (
                      <span
                        className={`rounded-full px-1.5 text-[0.85em] ${on ? "bg-white/25" : "bg-blue-50 text-blue-700"}`}
                      >
                        {n}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {/* 품목 · 사이즈 · 수량 (subgrid 로 칸 맞춤) */}
          <div className="max-h-[22rem] overflow-y-auto rounded-md border border-gray-200 bg-white">
            <div className="grid grid-cols-[max-content_8rem_max-content] justify-between">
              <div className="col-span-3 grid grid-cols-subgrid h-[2rem] items-center border-b border-gray-200 bg-gray-50 px-12 font-semibold text-gray-600">
                <div className={isReplace ? "pl-7" : ""}>품목</div>
                <div>사이즈</div>
                <div>수량</div>
              </div>
              {items
                .map((r, i) => ({ r, i }))
                .filter(({ r }) => inSeason(r))
                .map(({ r, i }, vi) => (
                  <div
                    key={r["ITEM_CODE"]}
                    className={`col-span-3 grid grid-cols-subgrid h-[2.5rem] items-center border-b border-gray-100 px-12 last:border-b-0 ${
                      vi % 2 === 1 ? "bg-gray-50/60" : ""
                    }`}
                  >
                    <div className="flex h-full items-center gap-2">
                      {isReplace && (
                        <div className="mainInput flex w-5 items-center justify-center">
                          <CommonChk id={`chk${i}`} value={!!r["CHK"]} onChange={(v) => changeItem(i, "CHK", v)} />
                        </div>
                      )}
                      <span className="font-medium text-gray-700">{r["ITEM_NAME"]}</span>
                    </div>
                    <div className="mainInput h-full py-1">
                      {r["SIZE_TYPE"] ? (
                        <CommonDropDown
                          id={`size${i}`}
                          data={sizeAll.filter((z) => z["VALUE1_CHAR"] === r["SIZE_TYPE"])}
                          header={SIZE_HEADER}
                          dropHeight="12rem"
                          inputKey={{
                            key: "CODE_CODE",
                            showKey: "0",
                            value: r["SIZE_CODE"],
                          }}
                          onClick={(v) => changeItem(i, "SIZE_CODE", v?.["CODE_CODE"] || "")}
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center text-gray-400">사이즈 없음</span>
                      )}
                    </div>
                    <div className="mainInput flex h-full items-center py-1">
                      {isReplace ? (
                        <div className="h-full w-[4rem]">
                          <CommonInput
                            id={`qty${i}`}
                            value={String(r["QTY"])}
                            holder={`최대 ${r["MAX_QTY"] || 1}`}
                            onChange={(v) => changeItem(i, "QTY", getInt(v))}
                          />
                        </div>
                      ) : (
                        <span className="font-semibold text-slate-800">{r["ISSUE_QTY"]}개</span>
                      )}
                    </div>
                  </div>
                ))}
            </div>
            {items.length === 0 && (
              <div className="flex h-10 items-center justify-center text-gray-400">신청할 수 있는 품목이 없습니다.</div>
            )}
          </div>
        </GearSection>
      )}
      <GearConfirm
        open={agreeOpen}
        maxW="46rem"
        title="피복 지급 동의서"
        desc="내용을 확인하고 동의하면 신청됩니다."
        okText="동의하고 신청"
        onCancel={() => setAgreeOpen(false)}
        onOk={() => {
          setAgreeOpen(false);
          saveClick(true);
        }}
      >
        <GearAgreeDoc
          user={user}
          sizeOf={(code) => {
            const r = items.find((x) => x["CHK"] && x["ITEM_CODE"] === code);
            if (!r) return "";
            return r["SIZE_TYPE"] ? names.size?.[r["SIZE_CODE"]] || r["SIZE_CODE"] : "○";
          }}
        />
      </GearConfirm>
    </div>
  );
}
