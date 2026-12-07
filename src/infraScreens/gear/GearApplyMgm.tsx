import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import store, { type RootState } from "../../slices/store";
import { CommonDropDown } from "../../comp/DropDown";
import { commonHeader2 } from "../../Util/Header";
import { downloadBase64, cancelStatusName, formatTime, pickupCalList, PICKUP_TIMES } from "./GearUtil";
import { GearAgreeDoc, GearConfirm } from "./GearComp";
import type { DefInfraComp, PageHandle, TableRow } from "../../Util/Type";
import { getApi, getClass, openModal, sendErr, sendLoading } from "../../Util/Util";
import { CommonContainer } from "../../comp/Container";
import { Btn } from "../../comp/Btn";
import { CommonInput } from "../../comp/Input";
import dayjs from "dayjs";
import {
  PiArrowRightLight,
  PiCalendarBlankLight,
  PiCalendarCheckLight,
  PiCalendarPlusLight,
  PiClockLight,
  PiFileTextLight,
  PiInfoLight,
  PiPencilSimpleLight,
  PiTShirtLight,
  PiArrowsClockwiseLight,
  PiFileXlsLight,
  PiSparkleLight,
} from "react-icons/pi";
import {
  canCancel,
  canChangePickup,
  canPickup,
  canSizeChange,
  changeUntil,
  checking,
  checkPickup,
  dDay,
  formatDate,
  gcodeNames,
  isPaydayApply,
  isVisitPassed,
  itemTitle,
  normalizeGearRows,
  pickupDayList,
  pickupTimeRows,
  replaceReasonName,
  sizeDeadline,
  toNameMap,
  type GearNames,
  visitText,
  WEEK,
} from "./GearUtil";
import { createPortal } from "react-dom";
import type { IconType } from "react-icons";

//APPLY L010 피복 신청 (직원)
const GearApplyMgm = forwardRef<PageHandle, DefInfraComp>(({ pgmId, deviceType }, ref) => {
  const [grid1, setGrid1] = useState<TableRow[]>([]);
  const [items, setItems] = useState<Record<string, TableRow[]>>({}); //신청 SID → 품목
  const [names, setNames] = useState<GearNames>({});
  const [year, setYear] = useState(dayjs().format("YYYY"));
  //사이즈 변경
  const [seasonRows, setSeasonRows] = useState<TableRow[]>([]);
  const [itemRows, setItemRows] = useState<TableRow[]>([]);
  const [sizeAll, setSizeAll] = useState<TableRow[]>([]);
  const [editSid, setEditSid] = useState("");
  const [editSize, setEditSize] = useState<Record<string, string>>({});

  //정기 일괄 신청 : 팀장 · 부팀장 · 담당자 (POSTN VALUE5_CHAR = 'Y')
  const userHrtau = useSelector(
    (state: RootState) => state.user.userInfo?.relArray.filter((ur) => ur["CLASS_CODE"] === "HRTAU") ?? [],
  );
  const [regularDepts, setRegularDepts] = useState<TableRow[]>([]);
  const [regularDept, setRegularDept] = useState("");

  useImperativeHandle(ref, () => ({
    async onModalPayload(payload: TableRow) {
      //방문 예약 실패 시 조회 후 예약 창 다시 열기
      if (payload?.["PICKUP_SID"]) pickupRetry.current = String(payload["PICKUP_SID"]);
      if (payload?.["SAVE"]) {
        searchClick();
      }
    },
  }));

  const allGrid = useMemo(() => normalizeGearRows(grid1, names), [grid1, names]);

  const pickupRetry = useRef("");
  useEffect(() => {
    if (!pickupRetry.current) return;
    const r = allGrid.find((x) => String(x["GEAR_APPLY_SID"]) === pickupRetry.current);
    if (!r) return;
    pickupRetry.current = "";
    pickupClick(r);
  }, [allGrid]);

  useEffect(() => {
    Promise.all([getClass("GRSEA", pgmId), getClass("GRITM", pgmId), getClass("GRSIZ", pgmId)]).then(
      ([season, item, size]) => {
        setNames({
          season: toNameMap(season),
          item: toNameMap(item),
          size: toNameMap(size),
          ...gcodeNames(),
        });
        setSeasonRows(season);
        setItemRows(item);
        setSizeAll(size);
      },
    );
    Promise.all([getClass("HRPAT", pgmId), getClass("POSTN", pgmId)]).then(([hrpat, postn]) => {
      const rows = hrpat.filter((d) =>
        userHrtau.some(
          (u) =>
            u["CODE_CODE"] === d["CODE_CODE"] &&
            postn.some((p) => p["CODE_CODE"] === u["VALUE2"] && p["VALUE5_CHAR"] === "Y"),
        ),
      );
      setRegularDepts(rows);
      setRegularDept(rows[0]?.["CODE_CODE"] || "");
    });
  }, []);

  //정기 일괄 양식
  async function regularDown() {
    if (!regularDept) {
      sendErr("부서를 선택하세요.");
      return;
    }
    sendLoading(true);
    const res = await getApi<{ fileName: string; file: string }>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyL010_002?deptCode=${regularDept}`,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (res.ok && res.data?.file) {
      downloadBase64(res.data.file, res.data.fileName);
    }
  }

  //정기 일괄 업로드 (한 줄이라도 틀리면 전체 취소)
  const [regularFile, setRegularFile] = useState<{
    name: string;
    size: number;
    base64: string;
  } | null>(null);
  function regularUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; //같은 파일 다시 고르기
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result || "").split(",")[1] || "";
      setRegularFile({ name: file.name, size: file.size, base64 });
    };
    reader.readAsDataURL(file);
  }

  async function regularSave() {
    if (!regularFile) return;
    const { base64 } = regularFile;
    setRegularFile(null);
    const tmp = new Map<string, any>();
    tmp.set("file", base64);
    sendLoading(true);
    const res = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearApplyM010_013`,
      params: tmp,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (res.ok) searchClick();
  }

  //연도 바뀌면 조회
  useEffect(() => {
    if (/^\d{4}$/.test(year)) searchClick();
  }, [year]);

  //목록 + 품목 조회
  const searchClick = useCallback(async () => {
    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/gear/getGearApplyL010_001?issueBaseYear=${year}&issueSeasonCode=&applyStatus=`,
      pgmId: pgmId,
    });
    const rows = (res.ok && res.data?.[0]) || [];
    const details = await Promise.all(
      rows.map((r) =>
        getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "GET",
          url: `/gear/getGearApplyM010_003?gearApplySid=${r["GEAR_APPLY_SID"]}`,
          pgmId: pgmId,
        }),
      ),
    );
    //회차 지급일은 매번 다시 읽음
    const season = await getClass("GRSEA", pgmId);
    sendLoading(false);
    if (season.length > 0) {
      setSeasonRows(season);
      setNames((p) => ({ ...p, season: toNameMap(season) }));
    }
    const map: Record<string, TableRow[]> = {};
    rows.forEach((r, i) => {
      map[r["GEAR_APPLY_SID"]] = (details[i].ok && details[i].data?.[0]) || [];
    });
    setItems(map);
    setGrid1(rows);
  }, [year]);

  const rootRef = useRef<HTMLDivElement>(null);
  //엔터 → 조회
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      //안 보이는 탭이면 조회 안 함
      if (!rootRef.current?.offsetParent) return;
      if (!/^\d{4}$/.test(year)) return;
      //모달 열려 있으면 조회 안 함
      if (store.getState().user.modalRoute.flag) return;

      e.preventDefault();

      const active = document.activeElement as HTMLElement | null;

      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.getAttribute("contenteditable") === "true")
      ) {
        active.blur();
      }

      setTimeout(() => {
        searchClick();
      }, 0);
    };

    window.addEventListener("keyup", handler, true);
    return () => window.removeEventListener("keyup", handler, true);
  }, [searchClick, year]);

  //품목 사이즈 구분 안 사이즈만
  const sizeRowsOf = (itemCode: string) => {
    const type = itemRows.find((x) => x["CODE_CODE"] === itemCode)?.["VALUE2_CHAR"];
    return sizeAll.filter((z) => z["VALUE1_CHAR"] === type);
  };

  function sizeEditClick(r: TableRow) {
    const map: Record<string, string> = {};
    (items[r["GEAR_APPLY_SID"]] || []).forEach((d) => {
      if (d["SIZE_CODE"] && d["SIZE_CODE"] !== "NONE") map[d["ITEM_CODE"]] = d["SIZE_CODE"];
    });
    setEditSize(map);
    setEditSid(String(r["GEAR_APPLY_SID"]));
  }

  //사이즈 변경 확인 창 (바뀌는 품목만)
  const [sizeConfirm, setSizeConfirm] = useState<{
    r: TableRow;
    changes: { item: string; from: string; to: string }[];
  } | null>(null);

  function sizeSaveClick(r: TableRow) {
    const sizeName = (code: string) => sizeAll.find((z) => z["CODE_CODE"] === code)?.["CODE_NAME"] || code;
    const changes = normalizeGearRows(items[r["GEAR_APPLY_SID"]] || [], names)
      .filter((d) => editSize[d["ITEM_CODE"]] !== undefined && editSize[d["ITEM_CODE"]] !== d["SIZE_CODE"])
      .map((d) => ({
        item: d["ITEM_NAME"],
        from: d["SIZE_NAME"],
        to: sizeName(editSize[d["ITEM_CODE"]]),
      }));
    if (changes.length === 0) {
      sendErr("바뀐 사이즈가 없습니다.");
      return;
    }
    setSizeConfirm({ r, changes });
  }

  async function sizeSave(r: TableRow) {
    setSizeConfirm(null);
    const tmp = new Map<string, any>();
    tmp.set("gearApplySid", r["GEAR_APPLY_SID"]);
    tmp.set(
      "itemArray",
      Object.entries(editSize).map(([itemCode, sizeCode]) => ({
        itemCode,
        sizeCode,
      })),
    );
    sendLoading(true);
    const res = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearApplyM010_014`,
      params: tmp,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (res.ok) {
      setEditSid("");
      searchClick();
    }
  }

  //방문 예약 · 예약 변경
  //고를 수 있는 날 = 7일 안, 가능한 시간이 있는 평일
  const [pickupEdit, setPickupEdit] = useState<{
    r: TableRow;
    date: string;
    time: string;
  } | null>(null);
  //매번 지금 기준으로 계산
  const pickupDays = pickupDayList();

  function pickupClick(r: TableRow) {
    const oldDate = formatDate(r["VISIT_DATE"]).replace(/\D/g, "");
    const date = pickupDays.includes(oldDate) ? oldDate : pickupDays[0] || "";
    const times = pickupTimeRows(date);
    const time = times.some((t) => t["CODE_CODE"] === r["VISIT_TIME"])
      ? r["VISIT_TIME"]
      : times[0]?.["CODE_CODE"] || "";
    setPickupEdit({ r, date, time });
  }

  async function pickupSave() {
    if (!pickupEdit) return;
    const { r, date, time } = pickupEdit;
    if (!canChangePickup(r["VISIT_DATE"], r["VISIT_TIME"])) {
      sendErr("방문 2시간 전부터는 예약을 변경할 수 없습니다.");
      return;
    }
    const msg = checkPickup(date, time);
    if (msg) {
      sendErr(msg);
      return;
    }
    const tmp = new Map<string, any>();
    tmp.set("gearApplySid", r["GEAR_APPLY_SID"]);
    tmp.set("pickupDate", date);
    tmp.set("pickupTime", time);
    setPickupEdit(null);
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
    if (res.ok) searchClick();
  }

  //지난 신청 더블클릭 → 상세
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

  //신청 취소 확인 창
  const [cancelConfirm, setCancelConfirm] = useState<TableRow | null>(null);

  //최초 신청 동의서 보기
  const [agreeView, setAgreeView] = useState<TableRow | null>(null);
  const user = useSelector((state: RootState) => state.user.userInfo);

  function cancelClick(r: TableRow) {
    setCancelConfirm(r);
  }

  async function cancelSave(r: TableRow) {
    setCancelConfirm(null);
    sendLoading(true);
    const res = await getApi<TableRow>({
      baseUrl: "INFRA",
      method: "POST",
      url: `/gear/setGearApplyM010_012?gearApplySid=${r["GEAR_APPLY_SID"]}`,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (res.ok) {
      searchClick();
    }
  }

  //진행 중 : 신청 · 부분지급
  const activeApps = useMemo(() => allGrid.filter((r) => ["APPLY", "PARTIAL"].includes(r["APPLY_STATUS"])), [allGrid]);

  //지난 신청 : 지급완료 · 취소
  const pastApps = useMemo(
    () =>
      allGrid
        .filter((r) => ["ISSUED", "CANCEL", "NOSHOW"].includes(r["APPLY_STATUS"]))
        .sort((a, b) => String(b["APPLY_TIME"]).localeCompare(String(a["APPLY_TIME"]))),
    [allGrid],
  );

  //맨 위 요약
  const nextVisit = useMemo(
    () =>
      activeApps
        .filter((r) => canPickup(r) && r["VISIT_DATE"])
        .filter((r) => !isVisitPassed(r["VISIT_DATE"], r["VISIT_TIME"]))
        .sort((a, b) =>
          `${a["VISIT_DATE"]}${a["VISIT_TIME"]}`.localeCompare(`${b["VISIT_DATE"]}${b["VISIT_TIME"]}`),
        )[0],
    [activeApps],
  );
  const needPickup = activeApps.filter((r) => canPickup(r) && !r["VISIT_DATE"]).length;
  //예약 안 한 신청 / 가까운 지급일
  const pickupTarget = activeApps.find((r) => canPickup(r) && !r["VISIT_DATE"]);
  const regNext = activeApps
    .filter((r) => isPaydayApply(r))
    .map((r) => ({ r, d: sizeDeadline(r, seasonRows) }))
    .filter((x): x is { r: TableRow; d: dayjs.Dayjs } => !!x.d)
    .sort((x, y) => {
      const past = (d: dayjs.Dayjs) => (dayjs().isAfter(d, "day") ? 1 : 0);
      return past(x.d) - past(y.d) || x.d.valueOf() - y.d.valueOf();
    })[0];

  const pc = deviceType === "PC";
  const [pastAll, setPastAll] = useState(false);

  //유형 탭
  const [typeTab, setTypeTab] = useState("ALL");
  const byTab = (r: TableRow) => typeTab === "ALL" || r["APPLY_TYPE"] === typeTab;
  const activeShow = activeApps.filter(byTab);
  const pastTab = pastApps.filter(byTab);
  const pastShow = pastAll ? pastTab : pastTab.slice(0, 3);
  const tabCount = (key: string) =>
    key === "ALL" ? allGrid.length : allGrid.filter((r) => r["APPLY_TYPE"] === key).length;

  return (
    <div ref={rootRef} className="py-1 pr-1">
      <div className="flex w-full flex-col gap-2">
        <CommonContainer
          title={`내 피복 (${year}년)`}
          titleAlign="END"
          deviceType={deviceType}
          childrenTitle={
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {/* 조회 연도 */}
              <div className="mainInput w-[9rem]">
                <CommonInput
                  id="gearApplyYear"
                  label="연도"
                  labelW="3rem"
                  holder="YYYY"
                  length={4}
                  value={year}
                  onChange={(v) => setYear(v)}
                />
              </div>
              <div className="ml-auto flex items-center gap-2">
                {/* 팀장 · 부팀장 · 담당자만 : 정기 일괄 */}
                {regularDepts.length > 0 && (
                  <>
                    {regularDepts.length > 1 && (
                      <div className="mainInput w-[12rem]">
                        <CommonDropDown
                          id="regularDept"
                          title="부서"
                          labelW="3rem"
                          data={regularDepts}
                          header={commonHeader2}
                          dropHeight="10rem"
                          inputKey={{
                            key: "CODE_CODE",
                            showKey: "0",
                            value: regularDept,
                          }}
                          onClick={(v) => setRegularDept(v?.["CODE_CODE"] || "")}
                        />
                      </div>
                    )}
                    <Btn txt="정기 양식" type="EXCEL" deviceType={deviceType} onClick={() => regularDown()} />
                    <Btn
                      txt="정기 일괄신청"
                      type="SAVE"
                      deviceType={deviceType}
                      onClick={() => document.getElementById("gearRegularUpload")?.click()}
                    />
                    <input
                      id="gearRegularUpload"
                      type="file"
                      accept=".xlsx"
                      className="hidden"
                      onChange={(e) => regularUpload(e)}
                    />
                  </>
                )}
                <Btn
                  txt="신청"
                  type="SAVE"
                  deviceType={deviceType}
                  onClick={() =>
                    openModal({
                      array: [
                        {
                          id: "GEAR_APPLY_INS",
                          name: "피복 신청",
                          param: {},
                        },
                      ],
                    })
                  }
                />
              </div>
            </div>
          }
        >
          <div className="flex flex-col gap-4 rounded-md bg-slate-50 p-3 text-[clamp(9px,0.65vw,13px)] text-slate-700">
            {/* 맨 위 알림 */}
            <ApplyNotice
              activeApps={activeApps}
              nextVisit={nextVisit}
              pickupTarget={pickupTarget}
              needPickup={needPickup}
              regNext={regNext}
              onPickup={pickupClick}
            />

            {/* 유형 탭 */}
            {allGrid.length > 0 && (
              <div className="flex">
                <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5">
                  {TYPE_TABS.map((t) => {
                    const on = typeTab === t.key;
                    const n = tabCount(t.key);
                    return (
                      <button
                        key={t.key}
                        type="button"
                        disabled={n === 0}
                        onClick={() => setTypeTab(t.key)}
                        className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition disabled:cursor-default disabled:opacity-40 ${
                          on ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {t.name}
                        <span className={on ? "text-blue-600" : "text-slate-400"}>{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 진행 중 신청 */}
            {activeShow.length > 0 && (
              <GearGroup title="진행 중인 신청" count={activeShow.length}>
                <div className="divide-y divide-slate-100">
                  {activeShow.map((r) => (
                    <ApplyActiveCard
                      key={String(r["GEAR_APPLY_SID"])}
                      r={r}
                      rows={normalizeGearRows(items[String(r["GEAR_APPLY_SID"])] || [], names)}
                      names={names}
                      pc={pc}
                      seasonRows={seasonRows}
                      editing={editSid === String(r["GEAR_APPLY_SID"])}
                      editSize={editSize}
                      setEditSize={setEditSize}
                      sizeRowsOf={sizeRowsOf}
                      onSizeEdit={sizeEditClick}
                      onSizeSave={sizeSaveClick}
                      onEditCancel={() => setEditSid("")}
                      onCancel={cancelClick}
                      onAgree={setAgreeView}
                      onPickup={pickupClick}
                    />
                  ))}
                </div>
              </GearGroup>
            )}

            {/* 지난 신청 (최근 3건 + 전체 보기) */}
            {pastTab.length > 0 && (
              <GearGroup
                title="지난 신청"
                count={pastTab.length}
                right={
                  pastTab.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setPastAll((p) => !p)}
                      className="rounded px-1.5 py-0.5 font-semibold text-slate-500 hover:bg-slate-100"
                    >
                      {pastAll ? "접기" : `전체 보기 (${pastTab.length})`}
                    </button>
                  )
                }
              >
                {pc && (
                  <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_10rem_9rem_6rem] gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-1.5 text-[0.9em] font-semibold text-slate-400">
                    <span>유형</span>
                    <span>품목</span>
                    <span>신청번호</span>
                    <span>일자</span>
                    <span>상태</span>
                  </div>
                )}
                <div className="divide-y divide-slate-100">
                  {pastShow.map((r) => (
                    <ApplyPastRow
                      key={String(r["GEAR_APPLY_SID"])}
                      r={r}
                      rows={normalizeGearRows(items[String(r["GEAR_APPLY_SID"])] || [], names)}
                      pc={pc}
                      onView={viewClick}
                    />
                  ))}
                </div>
              </GearGroup>
            )}

            {allGrid.length === 0 && (
              <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-slate-200 bg-white py-10 text-slate-400">
                <PiTShirtLight className="mb-1 h-8 w-8 text-slate-300" />
                <span className="font-semibold text-slate-600">{year}년 신청 내역이 없습니다</span>
                <span>오른쪽 위 [신청] 버튼으로 신청할 수 있습니다.</span>
              </div>
            )}
          </div>
        </CommonContainer>
        <GearConfirm
          open={!!regularFile}
          title="정기 일괄 신청하시겠습니까?"
          desc="양식에 적힌 팀원 정기 신청이 한 번에 접수됩니다."
          okText="신청"
          onCancel={() => setRegularFile(null)}
          onOk={() => regularSave()}
        >
          {regularFile && <GearRegularFile file={regularFile} />}
        </GearConfirm>
        <GearConfirm
          open={!!pickupEdit}
          title={pickupEdit?.r["VISIT_DATE"] ? "방문 예약을 변경하시겠습니까?" : "받으러 올 날짜를 선택해 주세요"}
          desc={
            pickupEdit &&
            `${pickupEdit.r["APPLY_TYPE_NAME"]} 건 · ${pickupEdit.r["APPLY_NO"]}${
              pickupEdit.r["VISIT_DATE"] ? ` · 지금 ${visitText(pickupEdit.r)}` : ""
            }`
          }
          okText={pickupEdit?.r["VISIT_DATE"] ? "변경" : "예약"}
          wide
          onCancel={() => setPickupEdit(null)}
          onOk={() => pickupSave()}
        >
          {pickupEdit && (
            <GearPickupPicker
              date={pickupEdit.date}
              time={pickupEdit.time}
              onChange={(date, time) => setPickupEdit((p) => p && { ...p, date, time })}
            />
          )}
        </GearConfirm>
        <GearConfirm
          open={!!sizeConfirm}
          title="사이즈를 변경하시겠습니까?"
          desc={sizeConfirm && `${sizeConfirm.r["APPLY_TYPE_NAME"]} 건 · ${sizeConfirm.r["APPLY_NO"]}`}
          okText="변경"
          onCancel={() => setSizeConfirm(null)}
          onOk={() => sizeConfirm && sizeSave(sizeConfirm.r)}
        >
          {sizeConfirm && <GearSizeChangeList changes={sizeConfirm.changes} />}
        </GearConfirm>
        <GearConfirm
          open={!!cancelConfirm}
          title="신청을 취소하시겠습니까?"
          desc={cancelConfirm && `${cancelConfirm["APPLY_TYPE_NAME"]} 건 · ${cancelConfirm["APPLY_NO"]}`}
          okText="신청 취소"
          danger
          onCancel={() => setCancelConfirm(null)}
          onOk={() => cancelConfirm && cancelSave(cancelConfirm)}
        >
          {cancelConfirm && (
            <GearCancelItems
              rows={normalizeGearRows(items[cancelConfirm["GEAR_APPLY_SID"]] || [], names)}
              visit={cancelConfirm["VISIT_DATE"] ? visitText(cancelConfirm) : ""}
            />
          )}
        </GearConfirm>
        <GearConfirm
          open={!!agreeView}
          maxW="46rem"
          title="피복 지급 동의서"
          desc={agreeView && `${agreeView["APPLY_TYPE_NAME"]} 건 · ${agreeView["APPLY_NO"]}`}
          okText="확인"
          onCancel={() => setAgreeView(null)}
          onOk={() => setAgreeView(null)}
        >
          {agreeView && (
            <GearAgreeDoc
              user={user}
              date={formatDate(agreeView["APPLY_TIME"]).replace(/-/g, ".")}
              sizeOf={(code) => {
                const d = (items[agreeView["GEAR_APPLY_SID"]] || []).find((x) => x["ITEM_CODE"] === code);
                if (!d) return "";
                return d["SIZE_CODE"] && d["SIZE_CODE"] !== "NONE"
                  ? names.size?.[d["SIZE_CODE"]] || d["SIZE_CODE"]
                  : "○";
              }}
            />
          )}
        </GearConfirm>
      </div>
    </div>
  );
});

export default GearApplyMgm;

/* ===== 신청 목록 조각 ===== */

//진행 중 신청 맨 위 알림 (다음 방문 · 예약 필요 · 지급일 · 확인 중)
function ApplyNotice({
  activeApps,
  nextVisit,
  pickupTarget,
  needPickup,
  regNext,
  onPickup,
}: {
  activeApps: TableRow[];
  nextVisit?: TableRow;
  pickupTarget?: TableRow;
  needPickup: number;
  regNext?: { r: TableRow; d: dayjs.Dayjs };
  onPickup: (r: TableRow) => void;
}) {
  const warn = !nextVisit && !!pickupTarget;
  const reg = !nextVisit && !warn ? regNext : undefined;
  //방문 시각 지남, 확인 전
  const chk = !nextVisit && !warn && !reg ? activeApps.find((r) => checking(r)) : undefined;
  const regN = reg ? reg.d.startOf("day").diff(dayjs().startOf("day"), "day") : 0;
  const nd = nextVisit ? dDay(nextVisit) : reg && regN >= 0 ? (regN === 0 ? "오늘" : `D-${regN}`) : null;
  const tag = nextVisit
    ? {
        txt: "방문 예약",
        cls: "bg-blue-50 text-blue-700",
        Icon: PiCalendarCheckLight,
        ic: "text-blue-600",
      }
    : warn
      ? {
          txt: "예약 필요",
          cls: "bg-blue-50 text-blue-700",
          Icon: PiCalendarPlusLight,
          ic: "text-blue-600",
        }
      : reg
        ? {
            txt: "정기 지급일",
            cls: "bg-blue-50 text-blue-700",
            Icon: PiCalendarBlankLight,
            ic: "text-blue-600",
          }
        : chk
          ? {
              txt: "확인 중",
              cls: "bg-slate-100 text-slate-600",
              Icon: PiClockLight,
              ic: "text-slate-400",
            }
          : null;
  //D-day
  const dBadge = nd && (
    <span
      className={`mx-1 rounded px-1.5 py-px align-middle text-[0.9em] font-bold ${
        nd === "오늘" ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-600"
      }`}
    >
      {nd}
    </span>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2">
      {tag ? (
        <>
          <tag.Icon className={`h-4 w-4 shrink-0 ${tag.ic}`} />
          <span className={`shrink-0 rounded px-1.5 py-px text-[0.9em] font-bold ${tag.cls}`}>{tag.txt}</span>
        </>
      ) : (
        <PiTShirtLight className="h-4 w-4 shrink-0 text-slate-400" />
      )}
      <span className="min-w-0 truncate text-slate-700">
        {nextVisit ? (
          <>
            <b className="text-slate-900">{visitText(nextVisit)}</b>
            {dBadge}, 관리부 총무팀으로 방문해 주세요
            <span className="text-slate-400">{` · ${nextVisit["APPLY_TYPE_NAME"]} 건`}</span>
          </>
        ) : warn ? (
          <>
            <b className="text-slate-900">{`${pickupTarget!["APPLY_TYPE_NAME"]} 건`}</b>
            {needPickup > 1 && ` 외 ${needPickup - 1}건`}, 받으러 올 날짜를 예약해 주세요
          </>
        ) : reg ? (
          <>
            <b className="text-slate-900">{`${reg.d.month() + 1}월 ${reg.d.date()}일 (${WEEK[reg.d.day()]})`}</b>
            {dBadge}
            {` ${reg.r["APPLY_TYPE"] === "INITIAL" ? "신규" : "정기"} 건 ${regN >= 0 ? "지급일입니다" : "지급 대기 중"}`}
          </>
        ) : chk ? (
          <>
            <b className="text-slate-900">{visitText(chk)}</b>
            {` 방문 예약한 ${chk["APPLY_TYPE_NAME"]} 건, 총무팀에서 방문 여부를 확인하고 있습니다`}
          </>
        ) : activeApps.length > 0 ? (
          "지급을 기다리고 있습니다"
        ) : (
          <span className="text-slate-500">진행 중인 신청이 없습니다</span>
        )}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-3">
        {nextVisit && canChangePickup(nextVisit["VISIT_DATE"], nextVisit["VISIT_TIME"]) && (
          <>
            <span className="text-[0.9em] font-semibold text-slate-500">
              {`${changeUntil(nextVisit)}까지 변경 가능`}
            </span>
            <GearActBtn txt="예약 변경" onClick={() => onPickup(nextVisit)} />
          </>
        )}
        {warn && (
          <GearActBtn
            txt={
              <>
                방문 예약 <PiArrowRightLight />
              </>
            }
            tone="primary"
            onClick={() => onPickup(pickupTarget!)}
          />
        )}
      </span>
    </div>
  );
}

//최초 신청 동의서 보기
const isAgreeApply = (r: TableRow) => r["APPLY_TYPE"] === "INITIAL";

//진행 중 신청 카드 (PC : 품목 목록 + 신청 요약 / 모바일 : 품목 표 + 버튼 줄)
function ApplyActiveCard({
  r,
  rows,
  names,
  pc,
  seasonRows,
  editing,
  editSize,
  setEditSize,
  sizeRowsOf,
  onSizeEdit,
  onSizeSave,
  onEditCancel,
  onCancel,
  onAgree,
  onPickup,
}: {
  r: TableRow;
  rows: TableRow[];
  names: GearNames;
  pc: boolean;
  seasonRows: TableRow[];
  editing: boolean;
  editSize: Record<string, string>;
  setEditSize: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  sizeRowsOf: (itemCode: string) => TableRow[];
  onSizeEdit: (r: TableRow) => void;
  onSizeSave: (r: TableRow) => void;
  onEditCancel: () => void;
  onCancel: (r: TableRow) => void;
  onAgree: (r: TableRow) => void;
  onPickup: (r: TableRow) => void;
}) {
  const partial = r["APPLY_STATUS"] === "PARTIAL";
  const dl = isPaydayApply(r) ? sizeDeadline(r, seasonRows) : null;
  const dd = dDay(r);
  const showKind = r["APPLY_TYPE"] === "INITIAL"; //신규 신청 : 정기 · 신규 품목 구분
  //지급일 · 방문 예약 안내
  const guide = (
    <>
      {canPickup(r) &&
        (r["VISIT_DATE"] ? (
          <>
            <PiCalendarCheckLight className="h-4 w-4 shrink-0 text-blue-600" />
            <span>
              방문 예약 <b className="text-slate-900">{visitText(r)}</b>
            </span>
            {checking(r) && <span className="text-slate-400">· 총무팀에서 방문 여부를 확인하고 있습니다</span>}
            {dd && dd !== "지남" && (
              <span
                className={`rounded px-1.5 py-px text-[0.9em] font-bold ${
                  dd === "오늘"
                    ? "bg-rose-50 text-rose-600"
                    : dd === "지남"
                      ? "bg-slate-100 text-slate-400"
                      : "bg-blue-50 text-blue-600"
                }`}
              >
                {dd}
              </span>
            )}
            {canSizeChange(r, seasonRows) && (
              <span className="text-slate-400">· 방문 예약 시간 전까지 사이즈를 변경할 수 있습니다</span>
            )}
          </>
        ) : (
          <>
            <PiCalendarPlusLight className="h-4 w-4 shrink-0 text-blue-600" />
            <span className="font-semibold text-blue-700">받으러 올 날짜를 예약해 주세요</span>
          </>
        ))}
      {/* 지급일 · 사이즈 변경 안내 */}
      {!canPickup(r) && dl && (
        <>
          <PiCalendarCheckLight className="h-4 w-4 shrink-0 text-blue-600" />
          <span>
            지급일 <b className="text-slate-900">{`${dl.month() + 1}월 ${dl.date()}일 (${WEEK[dl.day()]})`}</b>
            {/* D-day */}
            {(() => {
              const n = dl.startOf("day").diff(dayjs().startOf("day"), "day");
              if (n < 0) return null;
              return (
                <span
                  className={`ml-1.5 rounded px-1.5 py-px text-[0.9em] font-bold ${
                    n === 0 ? "bg-rose-50 text-rose-600" : "bg-blue-50 text-blue-600"
                  }`}
                >
                  {n === 0 ? "오늘" : `D-${n}`}
                </span>
              );
            })()}
            {canSizeChange(r, seasonRows) && (
              <span className="text-slate-400"> · 지급일 전까지 사이즈를 변경할 수 있습니다</span>
            )}
          </span>
        </>
      )}
      {!canPickup(r) && !dl && (
        <>
          <PiClockLight className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="text-slate-500">
            {canSizeChange(r, seasonRows) ? "지급 전까지 사이즈를 변경할 수 있습니다" : "지급을 기다리고 있습니다"}
          </span>
        </>
      )}
    </>
  );
  //요약 숫자
  const qtyAll = rows.reduce((a, d) => a + Number(d["APPLY_QTY"] || 0), 0);
  const regCnt = rows.filter((d) => d["REG_ITEM"] !== "N").length;
  const dayLeft = dl
    ? (() => {
        const n = dl.startOf("day").diff(dayjs().startOf("day"), "day");
        return n < 0 ? "-" : n === 0 ? "오늘" : `D-${n}`;
      })()
    : dd && dd !== "지남"
      ? dd
      : "-";
  //사이즈 변경 · 방문 예약 버튼 (오른쪽 패널)
  const pickBtn =
    canPickup(r) &&
    (!r["VISIT_DATE"]
      ? { txt: "방문 예약하기", primary: true }
      : canChangePickup(r["VISIT_DATE"], r["VISIT_TIME"])
        ? { txt: "예약 변경", primary: false }
        : null);
  const wideBtn = (primary: boolean, danger = false) =>
    `flex h-[2.6em] w-full items-center justify-center gap-1.5 rounded-md border font-semibold transition ${
      primary
        ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
        : danger
          ? "border-slate-200 bg-white text-rose-600 hover:bg-rose-50"
          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
    }`;
  if (pc)
    return (
      <div className="flex flex-col gap-3 px-4 py-3">
        {/* 머리 */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
          {typeIcon(r)}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-1.5">
              {typeChip(r)}
              <span className="truncate font-bold text-slate-900">{itemTitle(rows)}</span>
            </span>
            <span className="truncate text-[0.9em] text-slate-400">
              {r["APPLY_TIME"] && `${formatDate(r["APPLY_TIME"])} 신청`}
              {isPaydayApply(r) && ` · ${r["ISSUE_BASE_YEAR"]}년 ${r["SEASON_NAME"]}`}
              {` · ${r["APPLY_NO"]}`}
            </span>
          </div>
          {statusPill(r)}
        </div>

        <div className="flex items-start gap-5">
          {/* 품목 목록 */}
          <table className="min-w-0 flex-1 border-collapse text-left">
            <thead className="text-[0.9em] text-slate-500">
              <tr className="border-b border-slate-200">
                {showKind && <th className="w-[3.5rem] py-1.5 font-semibold">구분</th>}
                <th className="py-1.5 font-semibold">품목</th>
                <th className="w-[7rem] py-1.5 text-center font-semibold">사이즈</th>
                <th className="w-[4rem] py-1.5 text-center font-semibold">{partial ? "받음" : "수량"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d, i) => (
                <tr key={i} className="border-b border-slate-100">
                  {showKind && (
                    <td className="py-1.5">
                      {d["REG_ITEM"] === "N" ? (
                        <span className="text-blue-600">신규</span>
                      ) : (
                        <span className="text-slate-500">정기</span>
                      )}
                    </td>
                  )}
                  <td className="py-1.5 text-slate-800">{d["ITEM_NAME"]}</td>
                  <td className="py-1.5 text-center text-slate-800">
                    {editing && editSize[d["ITEM_CODE"]] !== undefined ? (
                      <GearSizePicker
                        title={d["ITEM_NAME"]}
                        data={sizeRowsOf(d["ITEM_CODE"])}
                        value={editSize[d["ITEM_CODE"]]}
                        onSelect={(code) => setEditSize((p) => ({ ...p, [d["ITEM_CODE"]]: code }))}
                      />
                    ) : d["SIZE_CODE"] !== "NONE" && d["SIZE_NAME"] ? (
                      d["SIZE_NAME"]
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="py-1.5 text-center text-slate-600">
                    {partial ? `${d["PROCESS_QTY"] ?? 0}/${d["APPLY_QTY"] ?? ""}` : d["APPLY_QTY"]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* 신청 요약 */}
          <div className="flex w-[28rem] shrink-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <span className="font-bold text-slate-900">신청 요약</span>
            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-[0.9em] text-slate-500">신청 품목</span>
                <span className="text-[1.5em] font-bold text-slate-900">
                  {rows.length}
                  <span className="text-[0.6em]">종</span>
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[0.9em] text-slate-500">전체 수량</span>
                <span className="text-[1.5em] font-bold text-slate-900">
                  {qtyAll}
                  <span className="text-[0.6em]">개</span>
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[0.9em] text-slate-500">{dl ? "지급일까지" : "방문일까지"}</span>
                <span className={`text-[1.5em] font-bold ${dayLeft === "오늘" ? "text-rose-600" : "text-blue-600"}`}>
                  {dayLeft}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 text-slate-600">
              <div className="flex justify-between">
                <span>신청 구분</span>
                <b className="text-slate-900">{r["APPLY_TYPE_NAME"]}</b>
              </div>
              <div className="flex justify-between">
                <span>{dl ? "지급 예정일" : "방문 예약"}</span>
                <b className="text-slate-900">
                  {dl
                    ? `${dl.month() + 1}월 ${dl.date()}일 (${WEEK[dl.day()]})`
                    : r["VISIT_DATE"]
                      ? visitText(r)
                      : canPickup(r)
                        ? "예약 전"
                        : "-"}
                </b>
              </div>
              {showKind && (
                <div className="flex justify-between">
                  <span>정기 / 신규 품목</span>
                  <b className="text-slate-900">{`${regCnt}종 / ${rows.length - regCnt}종`}</b>
                </div>
              )}
              {!editing && r["REPLACE_REASON"] && (
                <div className="flex justify-between">
                  <span>교체 사유</span>
                  <b className="text-slate-900">{replaceReasonName(r["REPLACE_REASON"], names)}</b>
                </div>
              )}
            </div>

            <div className="flex justify-center border-t border-slate-100 pt-3">{stepBar(r, seasonRows)}</div>
            {checking(r) && (
              <span className="text-center text-[0.9em] text-slate-400">총무팀에서 방문 여부를 확인하고 있습니다</span>
            )}

            {/* 사이즈 변경 */}
            {(editing || canSizeChange(r, seasonRows)) && (
              <div className="flex flex-col gap-2 rounded-lg bg-blue-50 p-3">
                <span className="flex items-center gap-1.5 font-semibold text-blue-700">
                  <PiInfoLight className="h-4 w-4" /> 사이즈 변경 가능
                </span>
                <span className="text-[0.9em] text-slate-600">
                  {dl
                    ? "지급일 전까지 신청한 피복의 사이즈를 변경할 수 있습니다."
                    : "방문 예약 시간 전까지 신청한 피복의 사이즈를 변경할 수 있습니다."}
                </span>
                {editing ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={wideBtn(false)} onClick={onEditCancel}>
                      취소
                    </button>
                    <button type="button" className={wideBtn(true)} onClick={() => onSizeSave(r)}>
                      저장
                    </button>
                  </div>
                ) : (
                  <button type="button" className={wideBtn(true)} onClick={() => onSizeEdit(r)}>
                    <PiPencilSimpleLight /> 사이즈 변경
                  </button>
                )}
              </div>
            )}

            {/* 방문 예약 · 동의서 · 취소 */}
            {!editing && (
              <div className="flex flex-col gap-2">
                {pickBtn && (
                  <button type="button" className={wideBtn(pickBtn.primary)} onClick={() => onPickup(r)}>
                    <PiCalendarPlusLight /> {pickBtn.txt}
                  </button>
                )}
                {isAgreeApply(r) && (
                  <button type="button" className={wideBtn(false)} onClick={() => onAgree(r)}>
                    <PiFileTextLight /> 동의서 보기
                  </button>
                )}
                {canCancel(r) && (
                  <button type="button" className={wideBtn(false, true)} onClick={() => onCancel(r)}>
                    신청 취소
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-2.5 px-4 py-3">
      {/* 머리 */}
      <div className="flex items-center gap-3">
        {typeIcon(r)}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            {typeChip(r)}
            <span className="truncate font-bold text-slate-900">{itemTitle(rows)}</span>
          </span>
          <span className="truncate text-[0.9em] text-slate-400">
            {r["APPLY_TIME"] && `${formatDate(r["APPLY_TIME"])} 신청`}
            {isPaydayApply(r) && ` · ${r["ISSUE_BASE_YEAR"]}년 ${r["SEASON_NAME"]}`}
            {` · ${r["APPLY_NO"]}`}
          </span>
        </div>
        {pc ? stepBar(r, seasonRows) : statusPill(r)}
      </div>

      {/* 품목 */}
      <div className="pl-10">
        <div className="flex flex-col gap-1.5">
          {/* 품목 표 (사이즈 변경도 여기서) */}
          <table className="w-full max-w-[36rem] border-collapse text-left">
            <thead className="bg-slate-50 text-[0.9em] text-slate-500">
              <tr>
                {showKind && (
                  <th className="w-[4.5rem] border border-slate-200 px-3 py-1 text-center font-semibold">구분</th>
                )}
                <th className="border border-slate-200 px-3 py-1 font-semibold">품목</th>
                <th className="w-[6rem] border border-slate-200 px-3 py-1 text-center font-semibold">사이즈</th>
                <th className="w-[5rem] border border-slate-200 px-3 py-1 text-center font-semibold">
                  {partial ? "받음" : "수량"}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d, i) => (
                <tr key={i}>
                  {showKind && (
                    <td className="border border-slate-200 px-3 py-1 text-center">
                      {d["REG_ITEM"] === "N" ? (
                        <span className="font-semibold text-blue-600">신규</span>
                      ) : (
                        <span className="text-slate-500">정기</span>
                      )}
                    </td>
                  )}
                  <td className="border border-slate-200 px-3 py-1 text-slate-700">{d["ITEM_NAME"]}</td>
                  <td className="border border-slate-200 px-3 py-1 text-center font-bold text-slate-900">
                    {editing && editSize[d["ITEM_CODE"]] !== undefined ? (
                      <GearSizePicker
                        title={d["ITEM_NAME"]}
                        data={sizeRowsOf(d["ITEM_CODE"])}
                        value={editSize[d["ITEM_CODE"]]}
                        onSelect={(code) =>
                          setEditSize((p) => ({
                            ...p,
                            [d["ITEM_CODE"]]: code,
                          }))
                        }
                      />
                    ) : d["SIZE_CODE"] !== "NONE" && d["SIZE_NAME"] ? (
                      d["SIZE_NAME"]
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="border border-slate-200 px-3 py-1 text-center text-slate-600">
                    {partial ? `${d["PROCESS_QTY"] ?? 0}/${d["APPLY_QTY"] ?? ""}` : d["APPLY_QTY"]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!editing && r["REPLACE_REASON"] && (
            <span className="inline-flex items-center gap-1 px-1 text-slate-500">
              교체 사유
              <b className="text-slate-700">{replaceReasonName(r["REPLACE_REASON"], names)}</b>
            </span>
          )}
        </div>
      </div>

      {/* 안내 · 버튼 */}
      <div className="ml-10 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-slate-600">{guide}</span>
        <div className="ml-auto flex items-center gap-1.5">
          {editing ? (
            <>
              <GearActBtn txt="취소" onClick={onEditCancel} />
              <GearActBtn txt="저장" tone="primary" onClick={() => onSizeSave(r)} />
            </>
          ) : (
            <>
              {canCancel(r) && <GearActBtn txt="신청 취소" tone="danger" onClick={() => onCancel(r)} />}
              {isAgreeApply(r) && <GearActBtn txt="동의서 보기" onClick={() => onAgree(r)} />}
              {canSizeChange(r, seasonRows) && <GearActBtn txt="사이즈 변경" onClick={() => onSizeEdit(r)} />}
              {canPickup(r) &&
                (!r["VISIT_DATE"] ? (
                  <GearActBtn
                    txt={
                      <>
                        방문 예약 <PiArrowRightLight />
                      </>
                    }
                    tone="primary"
                    onClick={() => onPickup(r)}
                  />
                ) : canChangePickup(r["VISIT_DATE"], r["VISIT_TIME"]) ? (
                  <GearActBtn txt="예약 변경" onClick={() => onPickup(r)} />
                ) : //방문 2시간 전부터 예약 변경 없음
                null)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

//지난 신청 한 줄 (더블클릭 → 신청 상세)
function ApplyPastRow({
  r,
  rows,
  pc,
  onView,
}: {
  r: TableRow;
  rows: TableRow[];
  pc: boolean;
  onView: (r: TableRow) => void;
}) {
  const cancel = r["APPLY_STATUS"] === "CANCEL";
  const when = cancel
    ? `${formatDate(r["APPLY_TIME"])} 신청`
    : r["APPLY_STATUS"] === "NOSHOW"
      ? `${formatDate(r["VISIT_DATE"])} 미방문`
      : `${formatDate(r["COMPLETE_TIME"])} 지급`;
  return pc ? (
    <div
      title="더블클릭하면 신청 상세"
      onDoubleClick={() => onView(r)}
      className={`grid cursor-pointer grid-cols-[3.5rem_minmax(0,1fr)_10rem_9rem_6rem] items-center gap-3 px-4 py-2 transition hover:bg-slate-50 ${cancel ? "text-slate-400" : ""}`}
    >
      <span>{typeChip(r)}</span>
      <span className="truncate">
        <span className={`font-semibold ${cancel ? "text-slate-400 line-through" : "text-slate-900"}`}>
          {itemTitle(rows)}
        </span>
      </span>
      <span className="truncate text-slate-400">{r["APPLY_NO"]}</span>
      <span className="truncate text-slate-500">{when}</span>
      <span className="flex">{statusPill(r)}</span>
    </div>
  ) : (
    <div
      onDoubleClick={() => onView(r)}
      className="flex cursor-pointer items-center gap-2.5 px-4 py-2 hover:bg-slate-50"
    >
      {typeChip(r)}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate font-semibold ${cancel ? "text-slate-400 line-through" : "text-slate-900"}`}>
          {itemTitle(rows)}
        </span>
        <span className="truncate text-[0.9em] text-slate-400">{when}</span>
      </div>
      {statusPill(r)}
    </div>
  );
}

//사이즈 고르기 (버튼 → 칩 판)
//판은 body 에 fixed, 밖 클릭 · 스크롤 시 닫힘
function GearSizePicker({
  title,
  data,
  value,
  onSelect,
}: {
  title: string; //품목 이름 (판 머리)
  data: TableRow[]; //CODE_CODE / CODE_NAME
  value: string;
  onSelect: (code: string) => void;
}) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selName = data.find((r) => r["CODE_CODE"] === value)?.["CODE_NAME"] || "선택";

  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setPos(null);
    };
    const closeAll = () => setPos(null);
    document.addEventListener("pointerdown", close);
    window.addEventListener("scroll", closeAll, true);
    window.addEventListener("resize", closeAll);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("scroll", closeAll, true);
      window.removeEventListener("resize", closeAll);
    };
  }, [pos]);

  function toggle() {
    if (pos) {
      setPos(null);
      return;
    }
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const W = 300;
    setPos({ left: Math.min(r.left, window.innerWidth - W - 8), top: r.bottom + 6 });
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        className={`inline-flex h-[1.9em] min-w-[3.5em] items-center justify-between gap-1 rounded border bg-white px-2 font-bold transition ${
          pos ? "border-blue-500 text-blue-600" : "border-slate-300 text-slate-900 hover:border-blue-400"
        }`}
      >
        {selName}
        <span className={`text-[0.7em] text-slate-400 transition ${pos ? "rotate-180" : ""}`}>▼</span>
      </button>
      {pos &&
        createPortal(
          <div
            ref={panelRef}
            style={{ left: pos.left, top: pos.top, width: 300 }}
            className="fixed z-[9999] rounded-lg border border-slate-200 bg-white p-2.5 text-[clamp(9px,0.65vw,13px)] shadow-lg"
          >
            <div className="mb-2 flex items-center justify-between px-0.5">
              <span className="font-bold text-slate-900">{title}</span>
              <span className="text-[0.9em] text-slate-400">사이즈 선택</span>
            </div>
            {data.length === 0 ? (
              <div className="py-2 text-center text-slate-400">고를 사이즈가 없습니다.</div>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5em,1fr))] gap-1.5">
                {data.map((r) => {
                  const on = r["CODE_CODE"] === value;
                  return (
                    <button
                      key={r["CODE_CODE"]}
                      type="button"
                      onClick={() => {
                        onSelect(r["CODE_CODE"]);
                        setPos(null);
                      }}
                      className={`whitespace-nowrap rounded-md border px-1.5 py-1.5 font-semibold transition ${
                        on
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600"
                      }`}
                    >
                      {r["CODE_NAME"]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

//유형별 아이콘
const TYPE_ICON: Record<string, { icon: IconType; tone: string; chip: string; dot: string }> = {
  INITIAL: {
    icon: PiSparkleLight,
    tone: "bg-blue-50 text-blue-600",
    chip: "bg-blue-50 text-blue-700 ring-blue-200",
    dot: "bg-blue-500",
  },
  REGULAR: {
    icon: PiCalendarBlankLight,
    tone: "bg-blue-50 text-blue-600",
    chip: "bg-blue-50 text-blue-700 ring-blue-200",
    dot: "bg-blue-500",
  },
  REPLACE: {
    icon: PiArrowsClockwiseLight,
    tone: "bg-blue-50 text-blue-600",
    chip: "bg-blue-50 text-blue-700 ring-blue-200",
    dot: "bg-blue-500",
  },
};

const TYPE_TABS = [
  { key: "ALL", name: "전체" },
  { key: "INITIAL", name: "신규" },
  { key: "REGULAR", name: "정기" },
  { key: "REPLACE", name: "교체" },
];

//상태 점 색
const STATUS_DOT: Record<string, string> = {
  APPLY: "bg-blue-500",
  PARTIAL: "bg-blue-500",
  ISSUED: "bg-emerald-500",
  CANCEL: "bg-slate-300",
  NOSHOW: "bg-rose-400",
};

//묶음 상자
function GearGroup({
  title,
  count,
  right,
  children,
}: {
  title: React.ReactNode;
  count?: number;
  right?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex min-h-[2em] items-center justify-between px-0.5">
        <h3 className="flex items-center gap-1.5 font-bold text-slate-900">
          {title}
          {count !== undefined && <span className="font-semibold text-slate-400">{count}</span>}
        </h3>
        {right}
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">{children}</div>
    </section>
  );
}

//작은 버튼
function GearActBtn({
  txt,
  onClick,
  tone = "default",
}: {
  txt: React.ReactNode;
  onClick: () => void;
  tone?: "default" | "primary" | "danger";
}) {
  const color =
    tone === "primary"
      ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
      : tone === "danger"
        ? "border-slate-200 bg-white text-rose-600 hover:bg-rose-50"
        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-[2.2em] shrink-0 items-center gap-1 rounded-md border px-2.5 font-semibold transition ${color}`}
    >
      {txt}
    </button>
  );
}

//유형 글자 칩 : [정기] [교체]
function typeChip(r: TableRow) {
  const t = TYPE_ICON[r["APPLY_TYPE"]];
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-px text-[0.9em] font-bold ring-1 ring-inset ${t?.chip || "bg-slate-50 text-slate-600 ring-slate-200"}`}
    >
      {r["APPLY_TYPE_NAME"]}
    </span>
  );
}

//유형 아이콘 원
function typeIcon(r: TableRow, size = "h-7 w-7") {
  const t = TYPE_ICON[r["APPLY_TYPE"]] || {
    icon: PiTShirtLight,
    tone: "bg-slate-100 text-slate-500",
  };
  const Icon = t.icon;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg ${size} ${t.tone}`}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

//상태 배지
function statusPill(r: TableRow) {
  const wait = checking(r);
  const reserved = !wait && r["APPLY_STATUS"] === "APPLY" && canPickup(r) && !!r["VISIT_DATE"];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-[0.9em] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
      <span
        className={`h-1.5 w-1.5 rounded-full ${wait ? "bg-slate-400" : reserved ? "bg-blue-500" : STATUS_DOT[r["APPLY_STATUS"]] || "bg-slate-300"}`}
      />
      {wait
        ? "확인 중"
        : reserved
          ? "방문 예약"
          : r["APPLY_STATUS"] === "CANCEL"
            ? cancelStatusName(r)
            : r["APPLY_STATUS_NAME"]}
    </span>
  );
}

//진행 단계 (지급일 건은 방문 예약 단계 없음)
function stepBar(r: TableRow, seasonRows: TableRow[]) {
  const reg = isPaydayApply(r);
  //지급일 또는 방문 일시
  const pay = reg ? sizeDeadline(r, seasonRows) : null;
  const vDay = dayjs(formatDate(r["VISIT_DATE"]));
  const labels = reg
    ? ["신청", pay ? `지급일 ${pay.month() + 1}/${pay.date()}` : "지급"]
    : [
        "신청",
        r["VISIT_DATE"] && vDay.isValid()
          ? `방문 예약 ${vDay.month() + 1}/${vDay.date()} ${formatTime(r["VISIT_TIME"])}`
          : "방문 예약",
        "지급",
      ];
  const last = labels.length - 1;
  //방문 시각 지남 → 확인 중
  const wait = checking(r);
  //지급 처리돼야 지급 단계
  const cur = r["APPLY_STATUS"] === "PARTIAL" || wait ? last : reg ? 0 : 1;
  return (
    <ol className="flex shrink-0 items-center gap-1.5 text-[0.9em]">
      {labels.map((l, i) => (
        <li key={l} className="flex items-center gap-1.5">
          {i > 0 && <span className={`h-px w-5 ${i <= cur ? "bg-blue-400" : "bg-slate-200"}`} />}
          <span
            className={`flex items-center gap-1 ${
              i < cur ? "text-slate-500" : i === cur ? "font-bold text-blue-600" : "text-slate-300"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                i < cur ? "bg-slate-400" : i === cur ? "bg-blue-600" : "bg-slate-200"
              }`}
            />
            {i === last && r["APPLY_STATUS"] === "PARTIAL" ? "부분 지급" : i === last && wait ? "확인 중" : l}
          </span>
        </li>
      ))}
    </ol>
  );
}

//정기 일괄 : 올린 파일
function GearRegularFile({ file }: { file: { name: string; size: number } }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 ring-1 ring-inset ring-slate-200">
        <PiFileXlsLight className="h-5 w-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-semibold text-slate-900">{file.name}</span>
        <span className="text-[0.85em] text-slate-400">
          {file.size >= 1024 * 1024
            ? `${(file.size / 1024 / 1024).toFixed(1)} MB`
            : `${Math.max(1, Math.round(file.size / 1024))} KB`}
        </span>
      </div>
    </div>
  );
}

//방문 예약 : 날짜 · 시간 고르기
function GearPickupPicker({
  date,
  time,
  onChange,
}: {
  date: string;
  time: string;
  onChange: (date: string, time: string) => void;
}) {
  const pickupDays = pickupDayList();
  const pickupCal = pickupCalList();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="font-semibold text-slate-500">날짜</span>
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <div className="grid grid-cols-5 border-b border-slate-200 bg-slate-50 text-center text-[0.85em] font-semibold text-slate-500">
            {["월", "화", "수", "목", "금"].map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-5 gap-1 p-1.5">
            {pickupCal.map((d) => {
              const dd = dayjs(d);
              const on = d === date;
              const ok = pickupDays.includes(d);
              const isToday = d === dayjs().format("YYYYMMDD");
              //첫 칸 · 1일은 월 표시
              const showMonth = d === pickupCal[0] || dd.date() === 1;
              if (!ok)
                return (
                  <span
                    key={d}
                    className="flex h-[2.6em] flex-col items-center justify-center rounded-md text-slate-300"
                  >
                    <span className="text-[0.95em]">{showMonth ? `${dd.month() + 1}/${dd.date()}` : dd.date()}</span>
                  </span>
                );
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    const times = pickupTimeRows(d);
                    onChange(d, times.some((t) => t["CODE_CODE"] === time) ? time : times[0]?.["CODE_CODE"] || "");
                  }}
                  className={`flex h-[2.6em] flex-col items-center justify-center rounded-md font-bold transition ${
                    on
                      ? "bg-blue-600 text-white"
                      : "bg-white text-slate-800 ring-1 ring-inset ring-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:ring-blue-300"
                  }`}
                >
                  <span className="leading-tight">{showMonth ? `${dd.month() + 1}/${dd.date()}` : dd.date()}</span>
                  {isToday && (
                    <span
                      className={`text-[0.75em] font-semibold leading-none ${on ? "text-blue-100" : "text-blue-600"}`}
                    >
                      오늘
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {/* 시간 : 오전 · 오후 */}
      {(() => {
        const okSet = new Set(pickupTimeRows(date).map((t) => t["CODE_CODE"]));
        const slots = PICKUP_TIMES.filter((t) => t < "1130" || t > "1300");
        const part = (label: string, list: string[]) => (
          <div className="flex flex-col gap-1">
            <span className="text-[0.85em] text-slate-400">{label}</span>
            <div className="grid grid-cols-5 gap-1.5">
              {list.map((t) => {
                const on = t === time;
                const ok = okSet.has(t);
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={!ok}
                    onClick={() => onChange(date, t)}
                    className={`flex h-[2.5em] flex-col items-center justify-center rounded-lg font-semibold tabular-nums transition ${
                      on
                        ? "bg-blue-600 text-white shadow-sm"
                        : ok
                          ? "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:ring-blue-300"
                          : "cursor-default bg-slate-50 font-normal text-slate-300"
                    }`}
                  >
                    {formatTime(t)}
                  </button>
                );
              })}
            </div>
          </div>
        );
        return (
          <div className="flex flex-col gap-1.5">
            <span className="font-semibold text-slate-500">시간</span>
            <div className="flex flex-col gap-2.5">
              {part(
                "오전",
                slots.filter((t) => t < "1200"),
              )}
              {part(
                "오후",
                slots.filter((t) => t >= "1200"),
              )}
            </div>
          </div>
        );
      })()}
      <span className="text-[0.85em] font-bold text-slate-600">
        예약 변경은 방문 2시간 전까지 가능 (이후에는 신청 취소 후 재신청)
      </span>
    </div>
  );
}

//사이즈 변경 : 바뀌는 품목
function GearSizeChangeList({ changes }: { changes: { item: string; from: string; to: string }[] }) {
  return (
    <div className="flex flex-col divide-y divide-slate-100 rounded-lg bg-slate-50 px-3">
      {changes.map((c) => (
        <div key={c.item} className="flex items-center justify-between gap-3 py-2">
          <span className="truncate text-slate-600">{c.item}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="text-slate-400 line-through">{c.from}</span>
            <PiArrowRightLight className="text-slate-400" />
            <b className="text-blue-600">{c.to}</b>
          </span>
        </div>
      ))}
    </div>
  );
}

//신청 취소 : 품목 · 방문 예약
function GearCancelItems({ rows, visit }: { rows: TableRow[]; visit: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col divide-y divide-slate-100 rounded-lg bg-slate-50 px-3">
        {rows.map((d, i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-2">
            <span className="truncate text-slate-600">{d["ITEM_NAME"]}</span>
            <span className="flex shrink-0 items-center gap-2">
              {d["SIZE_CODE"] !== "NONE" && d["SIZE_NAME"] && <b className="text-slate-900">{d["SIZE_NAME"]}</b>}
              <span className="text-slate-400">×{d["APPLY_QTY"]}</span>
            </span>
          </div>
        ))}
      </div>
      {visit && <span className="text-[0.9em] text-slate-500">방문 예약 {visit} 도 같이 취소됩니다.</span>}
    </div>
  );
}
