import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import store from "../../slices/store";
import { CommonDropDown } from "../../comp/DropDown";
import { commonHeader2 } from "../../Util/Header";
import { isModalOpen, ModalCust2, ToggleBtn } from "../../comp/Common";
import type { DefInfraComp, PageHandle, TableRow } from "../../Util/Type";
import { getApi, openModal, sendErr, sendLoading } from "../../Util/Util";
import { CommonContainer } from "../../comp/Container";
import { BtnCust } from "../../comp/Btn";
import { CommonInput } from "../../comp/Input";
import dayjs from "dayjs";
import {
  PiArrowRightLight,
  PiFileXlsLight,
  PiTShirtLight,
} from "react-icons/pi";
import { Badge } from "../../comp/Badge";
import { GearReturnCancelModal } from "./GearReturnInsert";
import { EmptyBox } from "../../comp/Box";
import { ListBox, ListItem, ListTable } from "../../comp/List";
import GearApplyDetail, {
  type DetailAct,
  type SizeEdit,
} from "./GearApplyDetail";
import {
  FONT,
  cx,
  codeKey,
  applyLabel,
  formatDate,
  sizesOf,
  sizeNameOf,
  normalizeGearRows,
  downloadBase64,
  itemTitle,
  totalText,
  visitText,
  statusOf,
  applyView,
  C,
} from "./GearUtil";

type RegularFile = { name: string; size: number; base64: string };
type SizeChange = { item: string; from: string; to: string };

const APPLY_HINT = "오른쪽 위 [신청] 버튼으로 신청할 수 있습니다.";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300";

const PAST_HEADS = ["유형", "신청", "품목", "일자", "상태", ""];
const PAST_GRID =
  "grid-cols-[3.5rem_minmax(0,1.2fr)_minmax(0,1.5fr)_8rem_6rem_4.5rem]";

const CARD = "rounded-xl border border-slate-200 bg-white";
const ROW_TEXT = "flex min-w-0 flex-1 flex-col gap-0.5";
const ROW_SUB = "truncate tabular-nums text-slate-500";
const titleCls = (r: TableRow) =>
  cx(
    "truncate font-semibold",
    statusOf(r) === "CANCEL" ? "text-slate-400 line-through" : "text-slate-900",
  );

const GearApplyMgm = forwardRef<PageHandle, DefInfraComp>(
  ({ pgmId, deviceType }, ref) => {
    const pc = deviceType === "PC";
    const [year, setYear] = useState(dayjs().format("YYYY"));
    const [grid1, setGrid1] = useState<TableRow[]>([]);
    const [items, setItems] = useState<Record<string, TableRow[]>>({});
    const [itemSizes, setItemSizes] = useState<TableRow[]>([]);
    const [typeTab, setTypeTab] = useState("ALL");
    const [typeRows, setTypeRows] = useState<TableRow[]>([]);
    const typeTabs = useMemo(
      () => [
        { key: "ALL", name: "전체" },
        ...typeRows.map((r) => ({ key: r["CODE_CODE"], name: r["CODE_NAME"] })),
      ],
      [typeRows],
    );
    const [regularDepts, setRegularDepts] = useState<TableRow[]>([]);
    const [regularDept, setRegularDept] = useState("");
    const [regularFile, setRegularFile] = useState<RegularFile | null>(null);
    const [editSid, setEditSid] = useState("");
    const [editSize, setEditSize] = useState<Record<string, string>>({});
    const [sizeConfirm, setSizeConfirm] = useState<{
      r: TableRow;
      changes: SizeChange[];
    } | null>(null);
    const [cancelConfirm, setCancelConfirm] = useState<TableRow | null>(null);
    const [returnMine, setReturnMine] = useState<TableRow | null>(null);
    const [returnItems, setReturnItems] = useState<TableRow[]>([]);
    const [returnTargets, setReturnTargets] = useState<TableRow[]>([]);
    const [returnCancel, setReturnCancel] = useState<TableRow | null>(null);

    const rootRef = useRef<HTMLDivElement>(null);
    const pickupRetry = useRef("");

    /* ===== 조회 ===== */

    useEffect(() => {
      searchSizes();
      searchReturn();
    }, [pgmId]);

    useEffect(() => {
      if (!regularDepts.some((d) => d["CODE_CODE"] === regularDept))
        setRegularDept(regularDepts[0]?.["CODE_CODE"] || "");
    }, [regularDepts, regularDept]);

    async function searchSizes() {
      const res = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/gear/getGearApplyM010_006`,
        pgmId: pgmId,
      });
      setItemSizes((res.ok && res.data?.[0]) || []);
    }

    async function searchReturn() {
      const [mine, dept] = await Promise.all([
        getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "GET",
          url: `/gear/getGearDeductM010_001?targetUserId=`,
          pgmId: pgmId,
        }),
        getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "GET",
          url: `/gear/getGearDeductM010_002`,
          pgmId: pgmId,
        }),
      ]);
      const me = (mine.ok && mine.data?.[0]?.[0]) || null;
      setReturnItems((mine.ok && mine.data?.[1]) || []);
      setReturnMine(me?.["RETURN_STATUS"] === "APPLY" ? me : null);
      if (me?.["CAN_RETURN_YN"] !== "Y") {
        setReturnTargets([]);
        return;
      }
      setReturnTargets([
        {
          CODE_CODE: me["USER_ID"],
          CODE_NAME: `${me["USER_NAME"]} (본인)`,
        },
        ...((dept.ok && dept.data?.[0]) || [])
          .filter((r) => r["RETURN_STATUS"] !== "RETURNED")
          .map((r) => ({
            CODE_CODE: r["USER_ID"],
            CODE_NAME: `${r["USER_NAME"]} (${r["USER_ID"]})`,
          })),
      ]);
    }

    const searchClick = useCallback(async () => {
      sendLoading(true);
      const res = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/gear/getGearApplyL010_001?issueBaseYear=${year}&issueSeasonCode=&applyStatus=`,
        pgmId: pgmId,
      });
      sendLoading(false);
      const map: Record<string, TableRow[]> = {};
      ((res.ok && res.data?.[1]) || []).forEach((d) => {
        (map[d["GEAR_APPLY_SID"]] ||= []).push(d);
      });
      setItems(map);
      setGrid1((res.ok && res.data?.[0]) || []);
      setRegularDepts((res.ok && res.data?.[2]) || []);
      setTypeRows((res.ok && res.data?.[3]) || []);
    }, [year, pgmId]);

    useEffect(() => {
      if (/^\d{4}$/.test(year)) searchClick();
    }, [year, searchClick]);

    useImperativeHandle(
      ref,
      () => ({
        async onModalPayload(payload: TableRow) {
          if (payload?.["PICKUP_SID"])
            pickupRetry.current = String(payload["PICKUP_SID"]);
          if (payload?.["NEW_SID"]) {
            setTypeTab("ALL");
            setShowPast(false);
            setSelSid(String(payload["NEW_SID"]));
          }
          if (payload?.["SAVE"]) searchClick();
          if (payload?.["SAVE"] || payload?.["RETURN"]) searchReturn();
        },
      }),
      [searchClick],
    );

    useEffect(() => {
      const handler = (e: KeyboardEvent) => {
        if (e.key !== "Enter") return;
        if (!rootRef.current?.offsetParent) return;
        if (!/^\d{4}$/.test(year)) return;
        if (store.getState().user.modalRoute.flag || isModalOpen()) return;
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
        setTimeout(() => searchClick(), 0);
      };
      window.addEventListener("keyup", handler, true);
      return () => window.removeEventListener("keyup", handler, true);
    }, [searchClick, year]);

    const allGrid = useMemo(() => normalizeGearRows(grid1), [grid1]);

    const rowsOf = (r: TableRow) =>
      normalizeGearRows(items[r["GEAR_APPLY_SID"]] || []);

    function pickupClick(r: TableRow) {
      openModal({
        array: [
          {
            id: "GEAR_VISIT_INS",
            name: r["VISIT_DATE"] ? "방문 예약 변경" : "방문 예약",
            param: { ROW: r },
          },
        ],
      });
    }

    function insertClick() {
      openModal({
        array: [
          {
            id: "GEAR_APPLY_INS",
            name: "피복 신청",
            param: { DEVICE_TYPE: deviceType },
          },
        ],
      });
    }

    function returnClick() {
      openModal({
        array: [
          {
            id: "GEAR_RETURN_INS",
            name: "퇴사 반납",
            param: {
              TARGETS: returnTargets,
              ITEM_SIZES: itemSizes,
              DEVICE_TYPE: deviceType,
            },
          },
        ],
      });
    }

    function viewClick(r: TableRow) {
      openModal({
        array: [
          {
            id: "GEAR_APPLY_VIEW",
            name: `신청 상세 (${r["APPLY_NO"]})`,
            param: { ROW: r },
          },
        ],
      });
    }

    function agreeClick(r: TableRow) {
      const sizes: Record<string, string> = {};
      (items[r["GEAR_APPLY_SID"]] || []).forEach((d) => {
        sizes[d["ITEM_CODE"]] =
          d["SIZE_CODE"] && d["SIZE_CODE"] !== "NONE" ? d["SIZE_NAME"] : "○";
      });
      openModal({
        array: [
          {
            id: "GEAR_APPLY_AGREE",
            name: "피복 지급 동의서",
            param: {
              DATA: {
                LABEL: applyLabel(r),
                DATE: formatDate(r["APPLY_TIME"]).replace(/-/g, "."),
                SIZES: sizes,
              },
              ITEM_SIZES: itemSizes,
            },
          },
        ],
      });
    }

    useEffect(() => {
      if (!pickupRetry.current) return;
      const r = allGrid.find(
        (x) => String(x["GEAR_APPLY_SID"]) === pickupRetry.current,
      );
      if (!r) return;
      pickupRetry.current = "";
      pickupClick(r);
    }, [allGrid]);

    /* ===== 화면 데이터 ===== */

    const activeApps = allGrid.filter((r) => r["PAST_YN"] !== "Y");
    const pastApps = allGrid
      .filter((r) => r["PAST_YN"] === "Y")
      .sort((a, b) =>
        String(b["APPLY_TIME"]).localeCompare(String(a["APPLY_TIME"])),
      );

    const activeShow =
      typeTab === "ALL"
        ? activeApps
        : activeApps.filter((r) => r["APPLY_TYPE"] === typeTab);
    const [showPast, setShowPast] = useState(false);
    const listRows = showPast ? pastApps : activeShow;
    const [selSid, setSelSid] = useState("");
    const selApp =
      listRows.find((r) => String(r["GEAR_APPLY_SID"]) === selSid) ||
      listRows[0];
    const tabCount: Record<string, number> = { ALL: allGrid.length };
    allGrid.forEach(
      (r) => (tabCount[r["APPLY_TYPE"]] = (tabCount[r["APPLY_TYPE"]] || 0) + 1),
    );

    /* ===== 정기 일괄 (팀장) ===== */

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
      if (res.ok && res.data?.file)
        downloadBase64(res.data.file, res.data.fileName);
    }

    function regularUpload(e: React.ChangeEvent<HTMLInputElement>) {
      const file = e.target.files?.[0];
      e.target.value = "";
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
      const tmp = new Map<string, any>();
      tmp.set("file", regularFile.base64);
      setRegularFile(null);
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

    /* ===== 사이즈 변경 ===== */

    const sizeRowsOf = (itemCode: string) => sizesOf(itemSizes, itemCode);

    function sizeEditClick(r: TableRow) {
      const map: Record<string, string> = {};
      (items[r["GEAR_APPLY_SID"]] || []).forEach((d) => {
        if (d["SIZE_CODE"] && d["SIZE_CODE"] !== "NONE")
          map[d["ITEM_CODE"]] = d["SIZE_CODE"];
      });
      setEditSize(map);
      setEditSid(String(r["GEAR_APPLY_SID"]));
    }

    function sizeSaveClick(r: TableRow) {
      const changes = rowsOf(r)
        .filter(
          (d) =>
            editSize[d["ITEM_CODE"]] !== undefined &&
            editSize[d["ITEM_CODE"]] !== d["SIZE_CODE"],
        )
        .map((d) => ({
          item: d["ITEM_NAME"],
          from: d["SIZE_NAME"],
          to: sizeNameOf(itemSizes, d["ITEM_CODE"], editSize[d["ITEM_CODE"]]),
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

    /* ===== 신청 취소 · 상세 ===== */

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
      if (res.ok) searchClick();
    }

    function selectApp(r: TableRow) {
      setSelSid(String(r["GEAR_APPLY_SID"]));
      setEditSid("");
    }

    const detailAct: DetailAct = {
      sizeEdit: sizeEditClick,
      sizeSave: sizeSaveClick,
      editCancel: () => setEditSid(""),
      cancel: setCancelConfirm,
      agree: agreeClick,
      pickup: pickupClick,
    };
    const sizeEdit: SizeEdit = {
      sid: editSid,
      size: editSize,
      setSize: setEditSize,
      rowsOf: sizeRowsOf,
    };
    const detailPanel = (r: TableRow) => (
      <GearApplyDetail
        key={String(r["GEAR_APPLY_SID"])}
        r={r}
        rows={rowsOf(r)}
        pc={pc}
        deviceType={deviceType}
        edit={sizeEdit}
        act={detailAct}
      />
    );

    return (
      <div ref={rootRef} className="py-1 pr-1">
        <div className="flex w-full flex-col gap-2">
          <CommonContainer
            title={`내 피복 (${year}년)`}
            titleAlign="END"
            deviceType={deviceType}
            childrenTitle={
              <div className="flex min-w-0 flex-1 items-center gap-2">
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
                            inputKey={codeKey(regularDept)}
                            onClick={(v) =>
                              setRegularDept(v?.["CODE_CODE"] || "")
                            }
                          />
                        </div>
                      )}
                      <BtnCust
                        txt="정기 양식"
                        type="EXCEL"
                        deviceType={deviceType}
                        onClick={() => regularDown()}
                      />
                      <BtnCust
                        txt="정기 일괄신청"
                        type="SAVE"
                        deviceType={deviceType}
                        onClick={() =>
                          document.getElementById("gearRegularUpload")?.click()
                        }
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
                  <BtnCust
                    txt="신청"
                    type="SAVE"
                    deviceType={deviceType}
                    onClick={() => insertClick()}
                  />
                </div>
              </div>
            }>
            <div
              className={cx(
                "flex flex-col gap-4 rounded-md bg-slate-50 p-3",
                "break-keep text-slate-700",
              )}
              style={{ fontSize: FONT }}>
              {returnTargets.length > 0 && (
                <div
                  className={cx(
                    CARD,
                    "flex items-center justify-between gap-3 px-4 py-3",
                  )}>
                  <span className={ROW_TEXT}>
                    <span className={cx(C.title, "text-[1.15em]")}>
                      퇴사 반납
                    </span>
                    <span className={cx(C.sub, "text-[1.05em]")}>
                      받은 피복을 반납할 날짜를 예약해 주세요
                    </span>
                  </span>
                  <BtnCust
                    txt="반납 신청"
                    type="SAVE"
                    deviceType={deviceType}
                    onClick={() => returnClick()}
                  />
                </div>
              )}
              {returnMine && (
                <div
                  className={cx(
                    CARD,
                    "flex items-center justify-between gap-3 px-4 py-3",
                  )}>
                  <span className={ROW_TEXT}>
                    <span className={cx(C.title, "text-[1.15em]")}>
                      퇴사 반납 예약 중
                    </span>
                    <span className={cx(C.bigNum, "text-blue-600")}>
                      {visitText(returnMine)} 방문
                    </span>
                  </span>
                  <div className="flex shrink-0 gap-1.5">
                    {returnMine["CHANGE_VISIT_YN"] === "Y" && (
                      <BtnCust
                        txt="예약 변경"
                        type="NONE"
                        deviceType={deviceType}
                        onClick={() =>
                          pickupClick({
                            ...returnMine,
                            GEAR_APPLY_SID: returnMine["RETURN_APPLY_SID"],
                            APPLY_TYPE_NAME: "퇴사 반납",
                          })
                        }
                      />
                    )}
                    <BtnCust
                      txt="예약 취소"
                      type="DELETE"
                      deviceType={deviceType}
                      onClick={() => setReturnCancel(returnMine)}
                    />
                  </div>
                </div>
              )}
              {allGrid.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="h-[2.2rem] w-[22rem] max-w-full">
                      <ToggleBtn
                        idx={
                          showPast
                            ? -1
                            : Math.max(
                                0,
                                typeTabs.findIndex((t) => t.key === typeTab),
                              )
                        }
                        array={typeTabs.map((t) => ({
                          key: t.key,
                          value: `${t.name} ${tabCount[t.key] || 0}`,
                        }))}
                        onClick={(k) => {
                          setTypeTab(k);
                          setShowPast(false);
                          setSelSid("");
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      aria-pressed={showPast}
                      onClick={() => {
                        setShowPast(true);
                        setSelSid("");
                        setEditSid("");
                      }}
                      className={cx(
                        "h-[2.2rem] rounded-sm border px-4 transition-colors",
                        FOCUS,
                        showPast
                          ? "border-blue-500 bg-blue-50 font-bold text-blue-500"
                          : "border-gray-300 bg-white text-gray-700 hover:bg-slate-50",
                      )}>
                      지난 신청{" "}
                      <span className="tabular-nums">{pastApps.length}</span>
                    </button>
                  </div>

                  {listRows.length === 0 ? (
                    <EmptyBox
                      icon={PiTShirtLight}
                      title={
                        showPast
                          ? "지난 신청이 없습니다"
                          : "진행 중인 신청이 없습니다"
                      }
                      sub={!showPast && APPLY_HINT}
                    />
                  ) : showPast ? (
                    <ListTable
                      heads={PAST_HEADS}
                      grid={PAST_GRID}
                      pc={pc}
                      rows={listRows.map((r) =>
                        pastRow(
                          r,
                          rowsOf(r),
                          <BtnCust
                            txt="상세"
                            type="NONE"
                            deviceType={deviceType}
                            onClick={() => viewClick(r)}
                          />,
                        ),
                      )}
                    />
                  ) : (
                    <div
                      className={cx(
                        "flex gap-3",
                        pc ? "min-h-[30rem]" : "flex-col",
                      )}>
                      <div
                        className={
                          pc ? "relative w-[26rem] shrink-0" : "w-full"
                        }>
                        <div
                          role="listbox"
                          aria-label="신청 목록"
                          className={cx(
                            "overflow-y-auto",
                            CARD,
                            pc ? "absolute inset-0" : "max-h-[20rem]",
                          )}>
                          {listRows.map((r) => (
                            <ListItem
                              key={String(r["GEAR_APPLY_SID"])}
                              mark={r["APPLY_TYPE_NAME"]}
                              title={listTitle(r, rowsOf(r))}
                              sub={whenLine(r)}
                              right={statusPill(r)}
                              on={r === selApp}
                              off={statusOf(r) === "CANCEL"}
                              onClick={() => selectApp(r)}
                            />
                          ))}
                        </div>
                      </div>
                      {selApp && (
                        <div
                          className={cx(
                            "flex flex-col overflow-hidden",
                            CARD,
                            pc ? "min-w-0 flex-1" : "w-full",
                          )}>
                          {detailPanel(selApp)}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {allGrid.length === 0 && (
                <EmptyBox
                  icon={PiTShirtLight}
                  title={`${year}년 신청 내역이 없습니다`}
                  sub={APPLY_HINT}
                />
              )}
            </div>
          </CommonContainer>

          <GearReturnCancelModal
            r={returnCancel}
            rows={returnItems}
            itemSizes={itemSizes}
            pgmId={pgmId}
            deviceType={deviceType}
            onClose={() => setReturnCancel(null)}
            onSaved={() => searchReturn()}
          />
          <ModalCust2
            open={!!regularFile}
            title="정기 일괄 신청"
            btn="신청"
            ask="정기 일괄 신청하시겠습니까?"
            sub="양식에 적힌 팀원 정기 신청이 한 번에 접수됩니다."
            deviceType={deviceType}
            onOk={() => regularSave()}
            onClose={() => setRegularFile(null)}>
            {regularFile && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <PiFileXlsLight className="h-6 w-6 shrink-0 text-emerald-600" />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold text-slate-900">
                    {regularFile.name}
                  </span>
                  <span className="text-[0.85em] tabular-nums text-slate-400">
                    {regularFile.size >= 1024 * 1024
                      ? `${(regularFile.size / 1024 / 1024).toFixed(1)} MB`
                      : `${Math.max(1, Math.round(regularFile.size / 1024))} KB`}
                  </span>
                </div>
              </div>
            )}
          </ModalCust2>
          <ModalCust2
            open={!!sizeConfirm}
            title="사이즈 변경"
            btn="변경"
            ask="사이즈를 변경하시겠습니까?"
            sub={sizeConfirm && applyLabel(sizeConfirm.r)}
            deviceType={deviceType}
            onOk={() => sizeConfirm && sizeSave(sizeConfirm.r)}
            onClose={() => setSizeConfirm(null)}>
            {sizeConfirm && (
              <ListBox
                rows={sizeConfirm.changes.map((c) => ({
                  label: c.item,
                  value: (
                    <>
                      <span className="text-slate-400 line-through">
                        {c.from}
                      </span>
                      <PiArrowRightLight className="text-slate-400" />
                      <b className="text-blue-600">{c.to}</b>
                    </>
                  ),
                }))}
              />
            )}
          </ModalCust2>
          <ModalCust2
            open={!!cancelConfirm}
            title="신청 취소"
            btn="신청 취소"
            btnType="DELETE"
            ask="신청을 취소하시겠습니까?"
            sub={
              cancelConfirm &&
              `${applyLabel(cancelConfirm)} · ${totalText(rowsOf(cancelConfirm), "APPLY_QTY")}`
            }
            deviceType={deviceType}
            onOk={() => cancelConfirm && cancelSave(cancelConfirm)}
            onClose={() => setCancelConfirm(null)}>
            {cancelConfirm && (
              <>
                <ListBox
                  scroll
                  rows={rowsOf(cancelConfirm).map((d) => ({
                    label: d["ITEM_NAME"],
                    value: (
                      <>
                        {d["SIZE_CODE"] !== "NONE" && d["SIZE_NAME"] && (
                          <b className="text-slate-900">{d["SIZE_NAME"]}</b>
                        )}
                        <span className="tabular-nums text-slate-400">
                          ×{d["APPLY_QTY"]}
                        </span>
                      </>
                    ),
                  }))}
                />
                {cancelConfirm["VISIT_DATE"] && (
                  <span className={C.sub}>
                    방문 예약 {visitText(cancelConfirm)} 도 같이 취소됩니다.
                  </span>
                )}
              </>
            )}
          </ModalCust2>
        </div>
      </div>
    );
  },
);

export default GearApplyMgm;

/* ===== 목록 조각 ===== */

function pastRow(r: TableRow, rows: TableRow[], btn: ReactNode) {
  const title = <div className={titleCls(r)}>{listTitle(r, rows)}</div>;
  return {
    key: String(r["GEAR_APPLY_SID"]),
    cells: [
      <div className={C.sub}>{r["APPLY_TYPE_NAME"]}</div>,
      title,
      <div
        className="truncate text-slate-600"
        title={rows.map((d) => d["ITEM_NAME"]).join(", ")}>
        {itemTitle(rows)}
      </div>,
      <div className={ROW_SUB}>{whenLine(r)}</div>,
      <div className="flex">{statusPill(r)}</div>,
      <div className="flex justify-end">{btn}</div>,
    ],
    small: (
      <>
        <div className={ROW_TEXT}>
          {title}
          <div className={ROW_SUB}>
            {itemTitle(rows)} · {whenLine(r)}
          </div>
        </div>
        {statusPill(r)}
        {btn}
      </>
    ),
  };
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

const whenLine = (r: TableRow) => applyView(r).when;

function statusPill(r: TableRow) {
  const { pill } = applyView(r);
  return (
    <Badge
      txt={pill.txt}
      className={cx("px-2.5 py-1 text-[0.9em]", pill.color)}
    />
  );
}
