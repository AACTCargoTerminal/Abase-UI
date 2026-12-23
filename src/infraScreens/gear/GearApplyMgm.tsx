import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import store from "../../slices/store";
import { CommonDropDown } from "../../comp/DropDown";
import { commonHeader2 } from "../../Util/Header";
import { ToggleBtn } from "../../comp/Common";
import type { DefInfraComp, PageHandle, TableRow } from "../../Util/Type";
import { getApi, openModal, sendErr, sendLoading } from "../../Util/Util";
import { CommonContainer } from "../../comp/Container";
import { Btn } from "../../comp/Btn";
import { CommonInput } from "../../comp/Input";
import dayjs from "dayjs";
import { PiArrowRightLight, PiFileXlsLight } from "react-icons/pi";
import {
  downloadBase64,
  formatDate,
  normalizeGearRows,
  sizesOf,
  sizeNameOf,
  visitText,
  cx,
  codeKey,
  applyLabel,
  C,
  FONT,
  FOCUS,
  EmptyBox,
  ConfirmBox,
  PastList,
  ApplyListRow,
  ApplyDetail,
  type SizeEdit,
  type DetailAct,
} from "./GearUtil";

const TYPE_TABS = [
  { key: "ALL", name: "전체" },
  { key: "INITIAL", name: "신규" },
  { key: "REGULAR", name: "정기" },
  { key: "REPLACE", name: "교체" },
];

type RegularFile = { name: string; size: number; base64: string };
type SizeChange = { item: string; from: string; to: string };

const APPLY_HINT = "오른쪽 위 [신청] 버튼으로 신청할 수 있습니다.";

const GearApplyMgm = forwardRef<PageHandle, DefInfraComp>(
  ({ pgmId, deviceType }, ref) => {
    const pc = deviceType === "PC";
    const [year, setYear] = useState(dayjs().format("YYYY"));
    const [grid1, setGrid1] = useState<TableRow[]>([]);
    const [items, setItems] = useState<Record<string, TableRow[]>>({});
    const [itemSizes, setItemSizes] = useState<TableRow[]>([]);
    const [typeTab, setTypeTab] = useState("ALL");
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

    const rootRef = useRef<HTMLDivElement>(null);
    const pickupRetry = useRef("");

    /* ===== 조회 ===== */

    useEffect(() => {
      searchSizes();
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
        },
      }),
      [searchClick],
    );

    useEffect(() => {
      const handler = (e: KeyboardEvent) => {
        if (e.key !== "Enter") return;
        if (!rootRef.current?.offsetParent) return;
        if (!/^\d{4}$/.test(year)) return;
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
            id: "GEAR_APPLY_MODAL",
            name: r["VISIT_DATE"] ? "방문 예약 변경" : "방문 예약",
            param: { MODE: "PICKUP", ROW: r },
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
              MODE: "AGREE",
              LABEL: applyLabel(r),
              DATE: formatDate(r["APPLY_TIME"]).replace(/-/g, "."),
              SIZES: sizes,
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
      <ApplyDetail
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
                      <Btn
                        txt="정기 양식"
                        type="EXCEL"
                        deviceType={deviceType}
                        onClick={() => regularDown()}
                      />
                      <Btn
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
            }>
            <div
              className={cx(
                "flex flex-col gap-4 rounded-md bg-slate-50 p-3",
                C.body,
              )}
              style={{ fontSize: FONT }}>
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
                                TYPE_TABS.findIndex((t) => t.key === typeTab),
                              )
                        }
                        array={TYPE_TABS.map((t) => ({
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
                        C.tabBtn,
                        FOCUS,
                        showPast ? C.tabOn : C.tabOff,
                      )}>
                      지난 신청{" "}
                      <span className="tabular-nums">{pastApps.length}</span>
                    </button>
                  </div>

                  {listRows.length === 0 ? (
                    <EmptyBox
                      title={
                        showPast
                          ? "지난 신청이 없습니다"
                          : "진행 중인 신청이 없습니다"
                      }
                      sub={!showPast && APPLY_HINT}
                    />
                  ) : showPast ? (
                    <PastList
                      rows={listRows}
                      rowsOf={rowsOf}
                      pc={pc}
                      deviceType={deviceType}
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
                            C.card,
                            pc ? "absolute inset-0" : "max-h-[20rem]",
                          )}>
                          {listRows.map((r) => (
                            <ApplyListRow
                              key={String(r["GEAR_APPLY_SID"])}
                              r={r}
                              rows={rowsOf(r)}
                              on={r === selApp}
                              onSel={selectApp}
                            />
                          ))}
                        </div>
                      </div>
                      {selApp && (
                        <div
                          className={cx(
                            "flex flex-col overflow-hidden",
                            C.card,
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
                  title={`${year}년 신청 내역이 없습니다`}
                  sub={APPLY_HINT}
                />
              )}
            </div>
          </CommonContainer>

          <ConfirmBox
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
          </ConfirmBox>
          <ConfirmBox
            open={!!sizeConfirm}
            title="사이즈 변경"
            btn="변경"
            ask="사이즈를 변경하시겠습니까?"
            sub={sizeConfirm && applyLabel(sizeConfirm.r)}
            deviceType={deviceType}
            onOk={() => sizeConfirm && sizeSave(sizeConfirm.r)}
            onClose={() => setSizeConfirm(null)}>
            {sizeConfirm && (
              <div className={C.grayList}>
                {sizeConfirm.changes.map((c) => (
                  <div key={c.item} className={C.grayRow}>
                    <span className="truncate text-slate-600">{c.item}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="text-slate-400 line-through">
                        {c.from}
                      </span>
                      <PiArrowRightLight className="text-slate-400" />
                      <b className="text-blue-600">{c.to}</b>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </ConfirmBox>
          <ConfirmBox
            open={!!cancelConfirm}
            title="신청 취소"
            btn="신청 취소"
            btnType="DELETE"
            ask="신청을 취소하시겠습니까?"
            sub={cancelConfirm && applyLabel(cancelConfirm)}
            deviceType={deviceType}
            onOk={() => cancelConfirm && cancelSave(cancelConfirm)}
            onClose={() => setCancelConfirm(null)}>
            {cancelConfirm && (
              <>
                <div className={C.grayList}>
                  {rowsOf(cancelConfirm).map((d, i) => (
                    <div key={i} className={C.grayRow}>
                      <span className="truncate text-slate-600">
                        {d["ITEM_NAME"]}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {d["SIZE_CODE"] !== "NONE" && d["SIZE_NAME"] && (
                          <b className="text-slate-900">{d["SIZE_NAME"]}</b>
                        )}
                        <span className="tabular-nums text-slate-400">
                          ×{d["APPLY_QTY"]}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
                {cancelConfirm["VISIT_DATE"] && (
                  <span className={C.note}>
                    방문 예약 {visitText(cancelConfirm)} 도 같이 취소됩니다.
                  </span>
                )}
              </>
            )}
          </ConfirmBox>
        </div>
      </div>
    );
  },
);

export default GearApplyMgm;
