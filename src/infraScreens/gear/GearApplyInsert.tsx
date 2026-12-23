import { useEffect, useMemo, useState } from "react";
import type { ModalComp, TableRow } from "../../Util/Type";
import {
  getApi,
  getInt,
  openModal,
  sendErr,
  sendLoading,
} from "../../Util/Util";
import { CommonDropDown } from "../../comp/DropDown";
import { CommonChk, CommonInput, CommonLabel } from "../../comp/Input";
import { useSelector } from "react-redux";
import type { RootState } from "../../slices/store";
import { Btn } from "../../comp/Btn";
import { commonHeader2 } from "../../Util/Header";
import { ModalCust, ToggleBtn } from "../../comp/Common";
import { GearAgreeDoc } from "./GearAgreeDoc";
import {
  codeKey,
  cx,
  sizesOf,
  sizeNameOf,
  pickupTimeRows,
  pickupDayRows,
  formatDate,
  formatTime,
  normalizeGearRows,
  cancelStatusName,
  MODAL_BODY,
  payDate,
  C,
  LABEL_W,
  FORM_SIZE_HEADER,
  STATUS_DOT,
  Field,
} from "./GearUtil";

export default function GearApplyInsert(props: ModalComp) {
  const viewSid = props.param?.["gearApplySid"] || 0;
  return viewSid ? (
    <ApplyView {...props} sid={viewSid} />
  ) : (
    <ApplyForm {...props} />
  );
}

/* ===== 신청 ===== */

function ApplyForm({ pgmId, onClose, headerAction, outParam }: ModalComp) {
  const [tabRows, setTabRows] = useState<TableRow[]>([]);
  const [itemSizes, setItemSizes] = useState<TableRow[]>([]);
  const [reasonRows, setReasonRows] = useState<TableRow[]>([]);
  const user = useSelector((state: RootState) => state.user.userInfo);
  const [typeRows, setTypeRows] = useState<TableRow[]>([]);
  const [typeIdx, setTypeIdx] = useState(0);
  const [items, setItems] = useState<TableRow[]>([]);
  const [replaceReason, setReplaceReason] = useState("");
  const [seasonTab, setSeasonTab] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [slots, setSlots] = useState<TableRow[]>([]);
  const [agreeOpen, setAgreeOpen] = useState(false);

  const typeRow = typeRows[typeIdx] || {};
  const available = typeRow["AVAILABLE_FLAG"] === "Y";
  const isReplace = typeRow["APPLY_TYPE"] === "REPLACE";
  const needSign = typeRow["NEED_SIGN_YN"] === "Y";
  const needAgree = typeRow["AGREE_YN"] === "Y";
  const needPickup = typeRow["VISIT_TYPE"] !== "PAYDAY";
  const checkedCount = items.filter((r) => r["CHK"]).length;

  const pickupDays = useMemo(() => pickupDayRows(slots), [slots]);
  const pickupTimes = useMemo(
    () => pickupTimeRows(slots, pickupDate),
    [slots, pickupDate],
  );
  useEffect(() => {
    if (!pickupDays.some((d) => d["CODE_CODE"] === pickupDate))
      setPickupDate(pickupDays[0]?.["CODE_CODE"] || "");
  }, [pickupDays]);
  useEffect(() => {
    if (!pickupTimes.some((t) => t["CODE_CODE"] === pickupTime))
      setPickupTime(pickupTimes[0]?.["CODE_CODE"] || "");
  }, [pickupTimes]);

  const tabsOf = (r: TableRow) => String(r["SEASON_TABS"] || "").split(",");
  const matchTab = (r: TableRow, tab: string) =>
    !tab || tabsOf(r).includes(tab);
  const seasonTabs = isReplace
    ? [
        { TAB_CODE: "", TAB_NAME: "전체" },
        ...tabRows.filter((t) => items.some((r) => matchTab(r, t["TAB_CODE"]))),
      ]
    : [];

  /* ===== 조회 ===== */

  useEffect(() => {
    searchType();
    searchSlots();
    searchSizes();
  }, []);

  useEffect(() => {
    if (headerAction?.type === "저장") saveClick();
  }, [headerAction?.type]);

  useEffect(() => {
    if (available) searchItems();
    else setItems([]);
  }, [typeRows, typeIdx]);

  async function searchType() {
    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_004?issueSeasonCode=`,
      pgmId: pgmId,
    });
    sendLoading(false);
    const rows = res.ok ? res.data?.[0] : undefined;
    if (!rows) return;
    setReasonRows(res.data?.[1] || []);
    setTypeRows(rows);
    setTypeIdx(
      Math.max(
        0,
        rows.findIndex((r) => r["AVAILABLE_FLAG"] === "Y"),
      ),
    );
  }

  async function searchItems() {
    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_001?applyType=${isReplace ? "REPLACE" : ""}&issueSeasonCode=`,
      pgmId: pgmId,
    });
    sendLoading(false);
    setTabRows((res.ok && res.data?.[1]) || []);
    setSeasonTab("");
    setItems(
      ((res.ok && res.data?.[0]) || []).map((r) => ({
        ...r,
        SIZE_CODE: r["MY_SIZE_CODE"] || "",
        QTY: 1,
        CHK: !isReplace,
      })),
    );
  }

  async function searchSlots() {
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_005`,
      pgmId: pgmId,
    });
    setSlots((res.ok && res.data?.[0]) || []);
  }

  async function searchSizes() {
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyM010_006`,
      pgmId: pgmId,
    });
    setItemSizes((res.ok && res.data?.[0]) || []);
  }

  function changeItem(idx: number, key: string, value: any) {
    setItems((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [key]: value } : r)),
    );
  }

  /* ===== 저장 ===== */

  async function saveClick(agreed = false) {
    const sel = items.filter((r) => r["CHK"]);
    if (!available) {
      sendErr(typeRow["REASON"] || "신청할 수 없습니다.");
      return;
    }
    if (needSign) {
      sendErr("서명을 등록하여 주세요.");
      return;
    }
    if (sel.length === 0) {
      sendErr("신청할 품목을 선택하세요.");
      return;
    }
    if (sel.some((r) => r["SIZE_TYPE"] && !r["SIZE_CODE"])) {
      sendErr("사이즈를 선택하지 않은 품목이 있습니다.");
      return;
    }
    if (isReplace && !replaceReason) {
      sendErr("교체 사유를 선택하세요.");
      return;
    }
    if (needPickup && (!pickupDate || !pickupTime)) {
      sendErr("방문 일시를 선택하세요.");
      return;
    }
    if (needAgree && !agreed) {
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
    const sid =
      res.data?.["O_GEAR_APPLY_SID"] ||
      res.data?.[0]?.["O_GEAR_APPLY_SID"] ||
      0;

    let pickupFail = false;
    if (needPickup) {
      const pick = new Map<string, any>();
      pick.set("gearApplySid", sid);
      pick.set("pickupDate", pickupDate);
      pick.set("pickupTime", pickupTime);
      const pickRes = await getApi<TableRow>({
        baseUrl: "INFRA",
        method: "POST",
        url: `/gear/setGearApplyM010_011`,
        params: pick,
        pgmId: pgmId,
        sucFlag: false,
      });
      pickupFail = !pickRes.ok;
    }
    sendLoading(false);
    onClose();
    outParam?.({
      SAVE: true,
      NEW_SID: sid,
      ...(needPickup ? { PICKUP_SID: pickupFail ? sid : 0 } : {}),
    });
  }

  /* ===== 화면 ===== */

  return (
    <div className={MODAL_BODY}>
      <div className={cx(C.box, "bg-slate-50")}>
        <div className={cx(C.title, "mb-3")}>신청 유형</div>
        <div className="flex flex-col gap-3">
          {typeRows.length > 0 && (
            <div className="h-[2.2rem]">
              <ToggleBtn
                idx={typeIdx}
                array={typeRows.map((r, i) => ({
                  key: String(i),
                  value: `${r["APPLY_TYPE_NAME"] || r["APPLY_TYPE"]}${r["AVAILABLE_FLAG"] === "Y" ? "" : " (불가)"}`,
                }))}
                onClick={(v) => setTypeIdx(getInt(v))}
              />
            </div>
          )}
          {typeRow["AVAILABLE_FLAG"] === "N" && (
            <div
              className={cx(
                C.warn,
                "border-rose-100 bg-rose-50/40 text-rose-700",
              )}>
              {typeRow["REASON"]}
            </div>
          )}
          {needSign && (
            <div
              className={cx(
                C.warn,
                "flex items-center justify-between gap-2 border-amber-100 bg-amber-50/40",
              )}>
              <span className="text-amber-800">
                신규 신청은 동의서 서명이 필요합니다. 서명 등록 후 다시
                신청하세요.
              </span>
              <div className="mainInput w-[6rem]">
                <Btn
                  txt="서명 등록"
                  type="NONE"
                  onClick={() => {
                    onClose();
                    openModal({
                      array: [
                        { id: "USER_INFO", name: "사용자 정보", param: {} },
                      ],
                    });
                  }}
                />
              </div>
            </div>
          )}
          {available && (
            <div className="grid grid-cols-2 gap-4">
              {isReplace ? (
                <Field>
                  <CommonDropDown
                    id="replaceReason"
                    title="교체 사유"
                    check={true}
                    labelW={LABEL_W}
                    data={reasonRows}
                    header={commonHeader2}
                    dropHeight="10rem"
                    inputKey={codeKey(replaceReason)}
                    onClick={(v) => setReplaceReason(v?.["CODE_CODE"] || "")}
                  />
                </Field>
              ) : (
                <div className="flex h-[2rem] items-center gap-2">
                  <div className="w-[6.5rem] shrink-0">
                    <CommonLabel
                      id="issueSeason"
                      label="지급 회차"
                      justify="START"
                    />
                  </div>
                  <span className={cx(C.title, "truncate")}>
                    {`${typeRow["ISSUE_BASE_YEAR"]}년 ${typeRow["SEASON_NAME"] || ""}`}
                  </span>
                </div>
              )}
            </div>
          )}
          {available && needPickup && (
            <div className="flex flex-wrap gap-4">
              <Field>
                <CommonDropDown
                  id="pickupDate"
                  title="방문일"
                  check={true}
                  labelW={LABEL_W}
                  data={pickupDays}
                  header={commonHeader2}
                  dropHeight="12rem"
                  inputKey={codeKey(pickupDate)}
                  onClick={(v) => setPickupDate(v?.["CODE_CODE"] || "")}
                />
              </Field>
              <Field>
                <CommonDropDown
                  id="pickupTime"
                  title="방문시간"
                  check={true}
                  labelW={LABEL_W}
                  data={pickupTimes}
                  header={commonHeader2}
                  dropHeight="12rem"
                  inputKey={codeKey(pickupTime)}
                  onClick={(v) => setPickupTime(v?.["CODE_CODE"] || "")}
                />
              </Field>
            </div>
          )}
        </div>
      </div>

      {available && (
        <div className={cx(C.box, "bg-white")}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className={C.title}>신청 품목</span>
            <span className={cx(C.sub, "tabular-nums")}>
              {isReplace
                ? `교체할 품목 체크 · 수량 입력${checkedCount > 0 ? ` · ${checkedCount}개 선택` : ""}`
                : "지난번 사이즈로 미리 골라 뒀어요"}
            </span>
          </div>
          {seasonTabs.length > 1 && (
            <div className="mb-2 h-[2.2rem] w-fit max-w-full">
              <ToggleBtn
                idx={Math.max(
                  0,
                  seasonTabs.findIndex((t) => t["TAB_CODE"] === seasonTab),
                )}
                array={seasonTabs.map((t) => {
                  const c = t["TAB_CODE"];
                  const n = items.filter(
                    (r) => r["CHK"] && matchTab(r, c),
                  ).length;
                  return {
                    key: c || "ALL",
                    value: n > 0 ? `${t["TAB_NAME"]} ${n}` : t["TAB_NAME"],
                  };
                })}
                onClick={(k) => setSeasonTab(k === "ALL" ? "" : k)}
              />
            </div>
          )}
          <div className="max-h-[22rem] overflow-y-auto rounded-md border border-slate-200 bg-white">
            <div className="grid grid-cols-[minmax(0,3fr)_minmax(8rem,2fr)_minmax(5rem,1fr)] gap-x-6">
              <div
                className={cx(
                  C.rowGrid,
                  "h-[2rem] border-b border-slate-200 bg-slate-50 font-semibold text-slate-500",
                )}>
                <div className={isReplace ? "pl-7" : ""}>품목</div>
                <div>사이즈</div>
                <div>수량</div>
              </div>
              {items
                .map((r, i) => ({ r, i }))
                .filter(({ r }) => matchTab(r, seasonTab))
                .map(({ r, i }, vi) => (
                  <div
                    key={r["ITEM_CODE"]}
                    className={cx(
                      C.rowGrid,
                      "h-[2.5rem] border-b border-slate-100 last:border-b-0",
                      vi % 2 === 1 && "bg-slate-50/60",
                    )}>
                    <div className="flex h-full items-center gap-2">
                      {isReplace && (
                        <div className="mainInput flex w-5 items-center justify-center">
                          <CommonChk
                            id={`chk${i}`}
                            value={!!r["CHK"]}
                            onChange={(v) => changeItem(i, "CHK", v)}
                          />
                        </div>
                      )}
                      <span className="text-slate-800">{r["ITEM_NAME"]}</span>
                    </div>
                    <div className="mainInput h-full w-[8rem] py-1">
                      {r["SIZE_TYPE"] ? (
                        <CommonDropDown
                          id={`size${i}`}
                          data={sizesOf(itemSizes, r["ITEM_CODE"])}
                          header={FORM_SIZE_HEADER}
                          dropHeight="12rem"
                          inputKey={codeKey(r["SIZE_CODE"])}
                          onClick={(v) =>
                            changeItem(i, "SIZE_CODE", v?.["CODE_CODE"] || "")
                          }
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center text-slate-400">
                          사이즈 없음
                        </span>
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
                        <span className="tabular-nums text-slate-800">
                          {r["ISSUE_QTY"]}개
                        </span>
                      )}
                    </div>
                  </div>
                ))}
            </div>
            {items.length === 0 && (
              <div className="flex h-10 items-center justify-center text-slate-400">
                신청할 수 있는 품목이 없습니다.
              </div>
            )}
          </div>
        </div>
      )}

      <ModalCust
        open={agreeOpen}
        size="lg"
        title="피복 지급 동의서"
        selectNod={0}
        childrenTitle={{
          0: [
            <Btn
              key="agree"
              txt="동의하고 신청"
              type="SAVE"
              onClick={() => {
                setAgreeOpen(false);
                saveClick(true);
              }}
            />,
          ],
        }}
        onClose={() => setAgreeOpen(false)}>
        <div className={MODAL_BODY}>
          <span className={C.sub}>내용을 확인하고 동의하면 신청됩니다.</span>
          <GearAgreeDoc
            user={user}
            sizeOf={(code) => {
              const r = items.find((x) => x["CHK"] && x["ITEM_CODE"] === code);
              if (!r) return "";
              return r["SIZE_TYPE"]
                ? sizeNameOf(itemSizes, r["ITEM_CODE"], r["SIZE_CODE"])
                : "○";
            }}
          />
        </div>
      </ModalCust>
    </div>
  );
}

/* ===== 신청 상세 ===== */

function ApplyView({ pgmId, onClose, sid }: ModalComp & { sid: number }) {
  const [detail, setDetail] = useState<TableRow[]>([]);

  useEffect(() => {
    (async () => {
      sendLoading(true);
      const res = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/gear/getGearApplyM010_003?gearApplySid=${sid}`,
        pgmId: pgmId,
      });
      sendLoading(false);
      if (res.ok && res.data?.[0]) setDetail(res.data[0]);
      else onClose();
    })();
  }, [sid]);

  const rows = useMemo(() => normalizeGearRows(detail), [detail]);
  const h = rows[0] || {};
  const status = h["APPLY_STATUS"];
  const pay = payDate(h);
  const visit = h["VISIT_DATE"]
    ? `${formatDate(h["VISIT_DATE"])} ${formatTime(h["VISIT_TIME"])}`
    : "";
  const round = `${h["ISSUE_BASE_YEAR"] || ""}년 ${h["SEASON_NAME"] || ""}`;
  const sum = (key: string) =>
    rows.reduce((a, r) => a + Number(r[key] || 0), 0);

  const facts: { label: string; value: string; strong?: boolean }[] =
    h["APPLY_TYPE"] === "REPLACE"
      ? [
          {
            label: "교체 사유",
            value: h["REPLACE_REASON_NAME"] || "-",
            strong: true,
          },
          { label: "방문 예약", value: visit || "예약 안 함", strong: true },
        ]
      : h["PAYDAY_YN"] === "Y"
        ? [
            { label: "지급 회차", value: round },
            {
              label: "정기 지급일",
              value: pay ? pay.format("YYYY-MM-DD") : "-",
              strong: true,
            },
          ]
        : [
            { label: "지급 회차", value: round },
            { label: "방문 예약", value: visit || "예약 안 함", strong: true },
          ];
  const doneLabel = {
    ISSUED: "지급 완료일",
    CANCEL: "취소일",
    NOSHOW: "미방문 처리일",
  }[status as string];
  if (doneLabel && h["COMPLETE_TIME"])
    facts.push({ label: doneLabel, value: formatDate(h["COMPLETE_TIME"]) });

  return (
    <div className={MODAL_BODY}>
      <div className="flex items-center gap-2">
        <span className="rounded bg-slate-50 px-1.5 py-px font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
          {h["APPLY_TYPE_NAME"] || ""}
        </span>
        <span className="text-[1.15em] font-semibold tabular-nums text-slate-900">
          {h["APPLY_NO"]}
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 font-semibold ring-1 ring-inset ring-slate-200">
          <span
            className={cx(
              "h-1.5 w-1.5 rounded-full",
              STATUS_DOT[status] || "bg-slate-300",
            )}
          />
          {status === "CANCEL" ? cancelStatusName(h) : h["APPLY_STATUS_NAME"]}
        </span>
      </div>

      <div
        className={cx("grid overflow-hidden", C.cardSm)}
        style={{
          gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))`,
        }}>
        {facts.map((f, i) => (
          <div
            key={f.label}
            className={cx(
              "flex flex-col gap-0.5 px-4 py-3",
              i > 0 && "border-l border-slate-100",
            )}>
            <span className="text-[0.9em] text-slate-400">{f.label}</span>
            <span
              className={cx(
                "truncate tabular-nums",
                f.strong ? C.title : "text-slate-700",
              )}>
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

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="font-bold text-slate-900">
            신청 품목{" "}
            <span className="font-normal tabular-nums text-slate-400">
              {rows.length}
            </span>
          </span>
          <span className="tabular-nums text-slate-400">
            받음 {sum("PROCESS_QTY")} / 신청 {sum("APPLY_QTY")}
          </span>
        </div>
        <div
          className={cx(
            "max-h-[18rem] divide-y divide-slate-100 overflow-y-auto",
            C.cardSm,
          )}>
          {rows.map((r, i) => (
            <div
              key={i}
              className="grid grid-cols-[minmax(0,1fr)_6rem_6rem_5rem] items-center gap-3 px-4 py-2">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-slate-900">
                  {r["ITEM_NAME"]}
                </span>
                {r["REG_ITEM"] === "N" && (
                  <span className="shrink-0 text-[0.85em] font-semibold text-blue-600">
                    신규
                  </span>
                )}
              </span>
              <span className="text-slate-600">
                {r["SIZE_CODE"] !== "NONE" && r["SIZE_NAME"] ? (
                  r["SIZE_NAME"]
                ) : (
                  <span className="text-slate-300">-</span>
                )}
              </span>
              <span className="tabular-nums text-slate-500">
                {Number(r["PROCESS_QTY"] || 0)} / {Number(r["APPLY_QTY"] || 0)}
                개
              </span>
              <span className="text-slate-500">{r["DETAIL_STATUS_NAME"]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
