import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  DefInfraComp,
  MenuBtnDataType,
  PageHandle,
  RowPrepType,
  TableHandle,
  TableHeaderType,
  TableRow,
} from "../../Util/Type";
import { CommonContainer, CommonTab } from "../../comp/Container";
import {
  base64ToPdfUrl,
  getApi,
  getClass,
  getInt,
  openModal,
  sendErr,
  sendLoading,
} from "../../Util/Util";
import { TableCust2 } from "../../comp/Table";
import {
  CommonDatePicker,
  CommonDropDown,
  CommonMonthDatePicker,
  CommonMultiDrop,
  CommonYearPicker,
} from "../../comp/DropDown";
import { commonHeader2, commonHeader5 } from "../../Util/Header";
import dayjs from "dayjs";
import "dayjs/locale/ko";
import { CommonChk, CommonInput, TimeInput } from "../../comp/Input";
import { Btn, BtnCust, MenuBtn } from "../../comp/Btn";
import { TbExclamationCircle } from "react-icons/tb";
import moment from "moment";
import { GearAgreeModal } from "../gear/GearApplyAgree";
import { cx } from "../gear/GearUtil";

dayjs.locale("ko");

const TABS = ["스케줄", "검토 리스트", "심야교통비", "연간현황"];
const BTN_ARRAY: MenuBtnDataType[] = [
  { KEY: "A", VALUE: "스케줄( 예정 )" },
  { KEY: "B", VALUE: "스케줄( 확정 )" },
  { KEY: "C", VALUE: "시간외근무 신청서 ( 일별 )" },
  { KEY: "F", VALUE: "시간외근무 신청서 ( 월별 )" },
  { KEY: "D", VALUE: "시간외근무 세부내역" },
  { KEY: "E", VALUE: "심야교통비 신청서 ( 월별 )" },
  { KEY: "G", VALUE: "심야교통비 세부내역" },
];

type ReqHandle = {
  search: ({ userNameP }: { userNameP: string }) => void;
  nameSend?: ({ userNameP }: { userNameP: string }) => void;
  timeSend?: (time: string) => void;
  flagSend?: (flag: boolean) => void;
  dropSend?: (select: string) => void;
};

type SetProp = {
  hrreq: TableRow[];
  pgmId: string;
  deptCode: string;
  terminalCode: string;
  date: string;
  userName: string;
  onClick?: (r: TableRow) => void;
};

const WorkHrMgm = forwardRef<PageHandle, DefInfraComp>(
  ({ outParam, param, pgmId, deviceType }, ref) => {
    const [tabSelect, setTabSelect] = useState(0);
    const [hrreq, setHrreq] = useState<TableRow[]>([]);
    const [hrpat, setHrpat] = useState<TableRow[]>([]);
    const [hrpatSelect, setHrpatSelect] = useState("");
    const [selectedDept, setSelectedDept] = useState<TableRow[]>([]);
    const [trmcd, setTrmcd] = useState<TableRow[]>([]);
    const [trmcdSelect, setTrmcdSelect] = useState("");
    const [date, setDate] = useState(dayjs().format("YYYYMM"));
    const [date2, setDate2] = useState(dayjs().format("YYYYMMDD"));
    const [date3, setDate3] = useState(dayjs().format("YYYY"));
    const [userName, setUserName] = useState("");
    const [time, setTime] = useState("");
    const [filterFlag, setFilterFlag] = useState(false);
    const [dropSelect, setDropSelect] = useState("C");
    const [chk, setChk] = useState(false);

    const apprRef = useRef<ReqHandle>(null);
    const beSchRef = useRef<ReqHandle>(null);
    const nightRef = useRef<ReqHandle>(null);
    const yearRef = useRef<ReqHandle>(null);

    const tabSend = useRef<TableRow | null>(null);

    useImperativeHandle(ref, () => ({
      onModalPayload(payload: TableRow) {
        if (payload?.["SAVE"]) {
          searchClick({});
        }
      },
    }));

    useEffect(() => {
      getClass("HRREQ", pgmId)
        .then((v) => setHrreq(v))
        .catch((r) => setHrreq([]));
      getClass("HRPAT", pgmId)
        .then((v) => setHrpat(v))
        .catch((r) => setHrpat([]));

      getClass("TRMCD", pgmId, true)
        .then(async (v) => setTrmcd(v))
        .catch((r) => setTrmcd([]));
    }, []);

    useEffect(() => {
      if (selectedDept.length > 0) {
        const tmp = selectedDept.map((v) => String(v?.["CODE_CODE"] || ""));
        setHrpatSelect(tmp.join(","));
      } else {
        setHrpatSelect("");
      }
    }, [selectedDept]);

    useEffect(() => {
      if (tabSelect === 1) {
        if (chk) {
          apprRef.current?.timeSend?.(date);
        } else {
          apprRef.current?.timeSend?.(date2);
        }
      }
    }, [chk, tabSelect, date, date2]);

    useEffect(() => {
      if (tabSelect === 0 && tabSend.current) {
        beSchRef.current?.search({ userNameP: tabSend.current.USER_NAME });
        setUserName(tabSend.current.USER_NAME);
        tabSend.current = null;
      }
    }, [tabSend, tabSelect, date]);

    const searchClick = useCallback(
      ({ num, userNameP }: { num?: number; userNameP?: string }) => {
        var tmpTabSelect = num ?? tabSelect;
        var tmpUserName = userNameP ?? userName;
        if (tmpTabSelect === 0) {
          beSchRef.current?.search({ userNameP: tmpUserName });
        } else if (tmpTabSelect === 1) {
          apprRef.current?.search({ userNameP: tmpUserName });
        } else if (tmpTabSelect === 2) {
          nightRef.current?.search({ userNameP: tmpUserName });
        } else if (tmpTabSelect === 3) {
          yearRef.current?.search({ userNameP: tmpUserName });
        }
      },
      [tabSelect, trmcdSelect, userName, apprRef, beSchRef, yearRef],
    );

    const getExcel = useCallback(
      async (flag: string) => {
        const ret = await getApi<string>({
          baseUrl: "INFRA",
          method: "GET",
          url: `/work/getWorkSch?teamCode=${hrpatSelect}&terminalCode=${trmcdSelect}&date=${date}&type=${flag}`,
          pgmId: pgmId,
          sucFlag: true,
        });

        if (ret.ok) {
          if (ret.data) {
            const base64 = ret.data;

            const byteCharacters = atob(base64);

            const byteNumbers = new Array(byteCharacters.length);

            for (let i = 0; i < byteCharacters.length; i++) {
              byteNumbers[i] = byteCharacters.charCodeAt(i);
            }

            const byteArray = new Uint8Array(byteNumbers);

            const blob = new Blob([byteArray], {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            });

            const url = window.URL.createObjectURL(blob);

            const a = document.createElement("a");

            a.href = url;
            if (flag === "Y") {
              a.download = `${dayjs().format("YYYY_MM_DD")}스케줄확정.xlsx`;
            } else {
              a.download = `${dayjs().format("YYYY_MM_DD")}스케줄예정.xlsx`;
            }

            document.body.appendChild(a);

            a.click();

            a.remove();

            window.URL.revokeObjectURL(url);
          }
        }
      },
      [hrpatSelect, trmcdSelect, date],
    );

    const getTimeExcel = useCallback(
      async (flag: "DAY" | "MON") => {
        if (!hrpatSelect) {
          sendErr("부서를 선택해주세요");
          return;
        }

        const params = new URLSearchParams({
          teamCode: hrpatSelect ?? "",
          terminalCode: trmcdSelect ?? "",
          date: date,
          userName: userName ?? "",
          type: flag,
        });

        const ret = await getApi<string>({
          baseUrl: "INFRA",
          method: "GET",
          url: `/work/getWorkTime?${params.toString()}`,
          pgmId: pgmId,
          sucFlag: true,
        });

        if (ret.ok) {
          if (ret.data) {
            const base64 = ret.data;

            const byteCharacters = atob(base64);

            const byteNumbers = new Array(byteCharacters.length);

            for (let i = 0; i < byteCharacters.length; i++) {
              byteNumbers[i] = byteCharacters.charCodeAt(i);
            }

            const byteArray = new Uint8Array(byteNumbers);

            const blob = new Blob([byteArray], {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            });

            const url = window.URL.createObjectURL(blob);

            const a = document.createElement("a");

            a.href = url;
            if (flag === "DAY") {
              a.download = `${dayjs().format("YYYY_MM_DD")}시간외근무(일별).xlsx`;
            } else {
              a.download = `${dayjs().format("YYYY_MM_DD")}시간외근무(월별).xlsx`;
            }

            document.body.appendChild(a);

            a.click();

            a.remove();

            window.URL.revokeObjectURL(url);
          }
        }
      },
      [hrpatSelect, trmcdSelect, userName, date],
    );

    const getNightInsExcel = useCallback(async () => {
      const ret = await getApi<string>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/work/getNightWorkIns?dateStr=${date}`,
        pgmId: pgmId,
        sucFlag: true,
      });

      if (ret.ok) {
        if (ret.data) {
          const base64 = ret.data;

          const byteCharacters = atob(base64);

          const byteNumbers = new Array(byteCharacters.length);

          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }

          const byteArray = new Uint8Array(byteNumbers);

          const blob = new Blob([byteArray], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          });

          const url = window.URL.createObjectURL(blob);

          const a = document.createElement("a");

          a.href = url;
          a.download = `${dayjs().format("YYYY_MM_DD")}심야교통비 신청서(월별).pdf`;

          document.body.appendChild(a);

          a.click();

          a.remove();

          window.URL.revokeObjectURL(url);
        }
      }
    }, [date]);

    const getNightDetailExcel = useCallback(async () => {
      const ret = await getApi<string>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/work/getNightDetail?dateStr=${date}`,
        pgmId: pgmId,
        sucFlag: true,
      });

      if (ret.ok) {
        if (ret.data) {
          const base64 = ret.data;

          const byteCharacters = atob(base64);

          const byteNumbers = new Array(byteCharacters.length);

          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }

          const byteArray = new Uint8Array(byteNumbers);

          const blob = new Blob([byteArray], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          });

          const url = window.URL.createObjectURL(blob);

          const a = document.createElement("a");

          a.href = url;
          a.download = `${dayjs().format("YYYY_MM_DD")}심야교통비 세부내역(월별).xlsx`;

          document.body.appendChild(a);

          a.click();

          a.remove();

          window.URL.revokeObjectURL(url);
        }
      }
    }, [date]);

    const getDetailExcel = useCallback(async () => {
      const ret = await getApi<string>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/work/getWorkDetail?teamCode=${hrpatSelect}&terminalCode=${trmcdSelect}&date=${date}`,
        pgmId: pgmId,
        sucFlag: true,
      });

      if (ret.ok) {
        if (ret.data) {
          const base64 = ret.data;

          const byteCharacters = atob(base64);

          const byteNumbers = new Array(byteCharacters.length);

          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }

          const byteArray = new Uint8Array(byteNumbers);

          const blob = new Blob([byteArray], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          });

          const url = window.URL.createObjectURL(blob);

          const a = document.createElement("a");

          a.href = url;
          a.download = `${dayjs().format("YYYY_MM_DD")}세부내역.xlsx`;

          document.body.appendChild(a);

          a.click();

          a.remove();

          window.URL.revokeObjectURL(url);
        }
      }
    }, [hrpatSelect, trmcdSelect, date]);

    return (
      <div className="pr-[0.5%] flex flex-col gap-3">
        <div className="grid grid-cols-[0.45fr_0.13fr_0.2fr] gap-x-3">
          <CommonContainer title="설정">
            <div className="grid grid-cols-[0.3fr_0.25fr_0.25fr_0.1fr_0.15fr] gap-x-3">
              {" "}
              <div className="mainInput">
                <CommonMultiDrop
                  id="hrpat"
                  data={hrpat}
                  header={commonHeader2}
                  title="부서"
                  labelW="25%"
                  btnShow="CODE_NAME"
                  value={selectedDept}
                  onChange={setSelectedDept}
                />{" "}
              </div>
              <div className="mainInput">
                {" "}
                <CommonDropDown
                  onClick={(r) => {
                    setTrmcdSelect(r?.["CODE_CODE"] || "");
                  }}
                  data={trmcd}
                  dropHeight="15rem"
                  header={commonHeader2}
                  id="trmcd"
                  inputKey={{
                    key: "CODE_CODE",
                    showKey: "0",
                    value: trmcdSelect,
                  }}
                  title="터미널"
                  labelW="25%"
                />
              </div>
              <CommonInput
                id="userName"
                value={userName}
                onChange={(v) => {
                  if (tabSelect === 1) {
                    apprRef.current?.nameSend?.({ userNameP: v });
                  } else if (tabSelect === 0) {
                    beSchRef.current?.nameSend?.({ userNameP: v });
                  }
                  setUserName(v);
                }}
                label="이름"
                labelW="30%"
                setClear={true}
              />
              <BtnCust
                txt="조회"
                type="SEARCH"
                onClick={() => {
                  searchClick({ num: tabSelect });
                }}
              />
              <MenuBtn
                data={BTN_ARRAY}
                txt="엑셀"
                type="EXCEL"
                onClick={(v) => {
                  if (v === "A") {
                    getExcel("N");
                  } else if (v === "B") {
                    getExcel("Y");
                  } else if (v === "C") {
                    getTimeExcel("DAY");
                  } else if (v === "D") {
                    getDetailExcel();
                  } else if (v === "F") {
                    getTimeExcel("MON");
                  } else if (v === "E") {
                    getNightInsExcel();
                  } else if (v === "G") {
                    getNightDetailExcel();
                  }
                }}
              />
            </div>
          </CommonContainer>
          {tabSelect !== 3 ? (
            <CommonContainer
              title="월 설정"
              childrenTitle={
                <div>
                  <CommonChk
                    id="chk"
                    onChange={(v) => {
                      setChk(v);
                    }}
                    value={chk}
                  />
                </div>
              }>
              <div className="mainInput">
                <CommonMonthDatePicker
                  id="date"
                  onClick={(v) => {
                    setDate(v);
                    setChk(true);
                  }}
                  value={date}
                />
              </div>
            </CommonContainer>
          ) : (
            <CommonContainer title="년설정">
              <div className="mainInput">
                <CommonYearPicker
                  id="date3"
                  onClick={(v) => setDate3(v)}
                  value={date3}
                />
              </div>
            </CommonContainer>
          )}
          {tabSelect === 1 && (
            <CommonContainer
              title="일 설정"
              width="60%"
              childrenTitle={
                <div>
                  <CommonChk
                    id="chk"
                    onChange={(v) => setChk(!v)}
                    value={!chk}
                  />
                </div>
              }>
              <div className="mainInput">
                <CommonDatePicker
                  id="date"
                  onClick={(v) => {
                    setDate2(v);
                    setChk(false);
                  }}
                  value={date2}
                />
              </div>
            </CommonContainer>
          )}
          {tabSelect === 0 && (
            <CommonContainer title="시간설정 ( 스케줄 전용 )">
              <div className="flex gap-3 ites-center">
                <div className="mainInput">
                  {" "}
                  <TimeInput
                    id="time"
                    value={time}
                    onChange={(v) => {
                      if (tabSelect === 0) {
                        beSchRef.current?.timeSend?.(v);
                      }
                      setTime(v);
                    }}
                  />
                </div>
                <div className="mainInput">
                  <BtnCust
                    txt={filterFlag ? "정렬" : "미정렬"}
                    type="NONE"
                    onClick={() => {
                      setFilterFlag((prev) => {
                        if (tabSelect === 0) {
                          beSchRef.current?.flagSend?.(!prev);
                        }
                        return !prev;
                      });
                    }}
                  />
                </div>
                <div className="mainInput">
                  <CommonDropDown
                    data={[
                      { CODE_CODE: "A", CODE_NAME: "예정" },
                      { CODE_CODE: "B", CODE_NAME: "최신" },
                      { CODE_CODE: "C", CODE_NAME: "예정+최신" },
                    ]}
                    dropHeight="10rem"
                    header={commonHeader2}
                    id="sch"
                    inputKey={{
                      key: "CODE_CODE",
                      showKey: "0",
                      value: dropSelect,
                    }}
                    onClick={(r) => {
                      if (tabSelect === 0) {
                        beSchRef.current?.dropSend?.(r.CODE_CODE);
                      }
                      setDropSelect(r.CODE_CODE);
                    }}
                  />
                </div>
              </div>
            </CommonContainer>
          )}
        </div>
        <CommonTab
          tabs={TABS}
          active={tabSelect}
          setActive={(v) => {
            setTabSelect(v);
          }}>
          <BeSchList
            hrreq={hrreq}
            pgmId={pgmId}
            ref={beSchRef}
            deptCode={hrpatSelect}
            terminalCode={trmcdSelect}
            userName={userName}
            date={date}
          />
          <ApproveList
            hrreq={hrreq}
            pgmId={pgmId}
            ref={apprRef}
            deptCode={hrpatSelect}
            terminalCode={trmcdSelect}
            userName={userName}
            date={date}
          />
          <NightList
            hrreq={hrreq}
            pgmId={pgmId}
            ref={nightRef}
            deptCode={hrpatSelect}
            terminalCode={trmcdSelect}
            userName={userName}
            date={date}
          />
          <YearList
            hrreq={hrreq}
            pgmId={pgmId}
            ref={yearRef}
            deptCode={hrpatSelect}
            terminalCode={trmcdSelect}
            userName={userName}
            date={date3}
            onClick={(r) => {
              tabSend.current = r;
              setDate(r.DATE);
              setTabSelect(0);
            }}
          />
        </CommonTab>
      </div>
    );
  },
);

export default WorkHrMgm;

const GRID1_APPR_HEADER: TableHeaderType[] = [
  { key: "CHK", value: "", w: "2rem" },
  { key: "REQ_DATE", value: "날짜", w: "6rem", sum: 0 },
  { key: "REQ_NAME", value: "상태", w: "8rem" },
  { key: "DEPT_NAME", value: "파트명", w: "8rem" },
  { key: "TERMINAL_NAME", value: "터미널", w: "4rem" },
  { key: "USER_NAME", value: "이름", w: "5rem" },
  { key: "SEQ", value: "순번", w: "2rem" },
  { key: "WORK_TYPE_NAME", value: "스케줄", w: "7rem" },
  { key: "REQ_START_TIME", value: "요청시작", w: "5rem" },
  { key: "REQ_END_TIME", value: "요청종료", w: "5rem" },
  { key: "CAPS_START_TIME", value: "캡스시작", w: "5rem" },
  { key: "CAPS_END_TIME", value: "캡스종료", w: "5rem" },
  {
    key: "ADD_WORK_HOUR",
    value: "연장근무",
    w: "4rem",
    sum: 1,
    type: "DOUBLE",
  },
  {
    key: "NIGHT_WORK_HOUR",
    value: "야간근무",
    w: "4rem",
    sum: 1,
    type: "DOUBLE",
  },
  {
    key: "HOLIDAY_WORK_HOUR",
    value: "휴일근무",
    w: "4rem",
    sum: 1,
    type: "DOUBLE",
  },
  {
    key: "HOLIDAY_ADD_HOUR",
    value: "휴일연장",
    w: "4rem",
    sum: 1,
    type: "DOUBLE",
  },
  { key: "IMG_FLAG", value: "서류유무", w: "4rem" },
  { key: "NEXT_MON_FLAG", value: "이월반영", w: "4rem" },
  { key: "REMARK", value: "사유", w: "12rem" },
  { key: "APPROVE_NAME", value: "승인자", w: "5rem" },
];
const ApproveList = forwardRef<ReqHandle, SetProp>(
  ({ hrreq, pgmId, deptCode, terminalCode, userName, date }, ref) => {
    const [hrreqHr, setHrreqHr] = useState<TableRow[]>([]);
    const [hrreqHrSelect, setHrreqHrSelect] = useState("T");

    useEffect(() => {
      setHrreqHr([
        { CODE_CODE: "", CODE_NAME: "-" },
        { CODE_CODE: "ZZ", CODE_NAME: "인사팀 미검토" },
        ...hrreq,
      ]);
    }, [hrreq]);

    const [grid1, setGrid1] = useState<TableRow[]>([]);
    const grid1Ref = useRef<TableHandle>(null);
    const [grid1Select, setGrid1Select] = useState<TableRow>({});

    const [otFlag, setOtFlag] = useState<boolean>(false);
    const [name, setName] = useState("");
    const [time, setTime] = useState("");
    const [next, setNext] = useState(false);

    useImperativeHandle(ref, () => ({
      search({ userNameP }) {
        searchClick();
      },
      nameSend({ userNameP }) {
        setName(String(userNameP ?? ""));
      },
      timeSend(time) {
        setTime(time);
      },
    }));

    const searchClick = useCallback(async () => {
      if (!deptCode) {
        sendErr("부서를 선택해주세요");
        return [];
      }

      const map = new Map<string, any>();
      map.set("type", "APPR");
      map.set("reqFlag", hrreqHrSelect || "");
      map.set("deptCode", deptCode || "");
      map.set("terminalCode", terminalCode || "");
      map.set("date", time);
      map.set("userName", "");

      sendLoading(true);

      const ret = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "POST",
        url: `/work/getWorkL010_008`,
        pgmId: pgmId,
        sucFlag: true,
        params: map,
      });

      sendLoading(false);

      if (ret.ok) {
        if (ret.data?.[0]) {
          setGrid1(ret.data[0]);
          return;
        }
      }

      setGrid1([]);
    }, [deptCode, userName, terminalCode, date, hrreqHrSelect, time]);
    const compClick = useCallback(async () => {
      const tmp = grid1Ref.current?.getChk();

      if (tmp && Object.keys(tmp).length > 0) {
        const reqArray = Object.values(tmp).map((v) => ({
          YEAR: v?.["YEAR"] || "",
          MON: v?.["MON"] || "",
          DAY: v?.["DAY"] || "",
          SEQ: v?.["SEQ"] || 0,
          USER_SID: v?.["USER_SID"] || "",
          DETAIL_STATUS: v?.["DETAIL_STATUS"] || "",
        }));
        const map = new Map<string, any>();
        map.set("reqFlag", "C");
        map.set("reqArray", reqArray);

        sendLoading(true);
        const ret = await getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "POST",
          url: `/work/setWorkL010_016`,
          pgmId: pgmId,
          sucFlag: true,
          params: map,
        });
        sendLoading(false);

        if (ret.ok) {
          await searchClick();
        }
      } else {
        sendErr("선택한 항목이 없습니다.");
        return;
      }
    }, [
      grid1Ref.current,
      hrreqHrSelect,
      deptCode,
      terminalCode,
      userName,
      date,
      otFlag,
    ]);

    const cancelClick = useCallback(async () => {
      const tmp = grid1Ref.current?.getChk();

      if (tmp && Object.keys(tmp).length > 0) {
        const reqArray = Object.values(tmp).map((v) => ({
          YEAR: v?.["YEAR"] || "",
          MON: v?.["MON"] || "",
          DAY: v?.["DAY"] || "",
          SEQ: v?.["SEQ"] || 0,
          USER_SID: v?.["USER_SID"] || "",
          DETAIL_STATUS: v?.["DETAIL_STATUS"] || "",
        }));
        const map = new Map<string, any>();
        map.set("reqFlag", "D");
        map.set("reqArray", reqArray);

        sendLoading(true);
        const ret = await getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "POST",
          url: `/work/setWorkL010_018`,
          pgmId: pgmId,
          sucFlag: true,
          params: map,
        });
        sendLoading(false);

        if (ret.ok) {
          searchClick();
        }
      } else {
        sendErr("선택한 항목이 없습니다.");
        return;
      }
    }, [
      grid1Ref.current,
      hrreqHrSelect,
      deptCode,
      terminalCode,
      userName,
      date,
    ]);

    const holdDocClick = useCallback(
      async ({ r, type }: { r: TableRow; type: string }) => {
        const map = new Map();
        map.set("year", r?.["YEAR"] || "");
        map.set("mon", r?.["MON"] || "");
        map.set("day", r?.["DAY"] || "");
        map.set("seq", r?.["SEQ"] || "0");
        map.set("userSid", r?.["USER_SID"] || "0");
        map.set("imgType", type);
        sendLoading(true);
        const ret = await getApi<TableRow[]>({
          baseUrl: "INFRA",
          method: "POST",
          url: `/work/setWorkM010_042`,
          pgmId: pgmId,
          sucFlag: true,
          params: map,
        });
        sendLoading(false);
        if (ret.ok) {
          if (ret.data) {
            const tmpArray = ret.data.map((v) => ({
              type: v?.["mime"] === "application/pdf" ? "PDF" : "IMG",
              data: base64ToPdfUrl(v?.["data"], v?.["mime"]),
              subject: v?.["remark"] || "",
            }));

            openModal({
              array: [
                {
                  id: "MSITP010",
                  name: "Print",
                  param: {
                    files: tmpArray,
                  },
                },
              ],
            });
          }
        }
      },
      [],
    );

    const filteredGrid1 = useMemo(() => {
      const keyword = name.trim().toLowerCase();

      return grid1.filter((row) => {
        const nameMatch =
          !keyword ||
          String(row.USER_NAME ?? "")
            .toLowerCase()
            .includes(keyword);

        const otMatch = !otFlag || String(row.REQ_START_TIME ?? "") !== "";

        const nextMatch = !next || String(row.NEXT_MON_FLAG ?? "N") === "N";

        return nameMatch && otMatch && nextMatch;
      });
    }, [grid1, name, otFlag, next]);

    return (
      <div className="grid grid-rows-[10rem_10rem_1fr] gap-2">
        <div>
          <CommonContainer
            title="검토 리스트"
            childrenTitle={
              <div className="flex items-center gap-3">
                <div className="mainInput">
                  <CommonDropDown
                    onClick={(r) => {
                      setHrreqHrSelect(r?.["CODE_CODE"] || "");
                    }}
                    data={hrreqHr}
                    dropHeight="10rem"
                    header={commonHeader2}
                    id="hrreqHr"
                    inputKey={{
                      key: "CODE_CODE",
                      showKey: "0",
                      value: hrreqHrSelect,
                    }}
                    title="필터"
                    labelW="20%"
                  />
                </div>
                <div className="mainInput">
                  <CommonChk
                    id="otFlag"
                    value={otFlag}
                    onChange={(v) => setOtFlag(v)}
                    title="시간외근무 유무"
                  />
                </div>
                <div className="mainInput">
                  <CommonChk
                    id="next"
                    value={next}
                    onChange={(v) => setNext(v)}
                    title="이월제거"
                  />
                </div>
                <div className="mainInput">
                  <BtnCust
                    txt="검토완료"
                    type="SAVE"
                    onClick={() => compClick()}
                  />
                </div>
                <div className="mainInput">
                  <BtnCust
                    txt="검토취소"
                    type="DELETE"
                    onClick={() => cancelClick()}
                  />
                </div>
                <div className="mainInput">
                  <BtnCust
                    txt="OT 반려"
                    type="NONE"
                    onClick={() => {
                      if (!grid1Select?.["USER_SID"]) {
                        sendErr("선택한행이 없습니다.");
                        return;
                      }

                      openModal({
                        array: [
                          {
                            id: "WORK_HR_REQ_DENY",
                            name: "OT 반려",
                            param: {
                              YEAR: grid1Select?.["YEAR"] || "",
                              MON: grid1Select?.["MON"] || "",
                              DAY: grid1Select?.["DAY"] || "",
                              USER_SID: grid1Select?.["USER_SID"] || "",
                              SEQ: grid1Select?.["SEQ"],
                              USER_ID: grid1Select?.["USER_ID"] || "",
                              USER_NAME: grid1Select?.["USER_NAME"] || "",
                              REQ_DATE: grid1Select?.["REQ_DATE"] || "",
                              TYPE: "HOLD",
                            },
                          },
                        ],
                      });
                    }}
                  />
                </div>
              </div>
            }>
            <div>
              <TableCust2
                body={filteredGrid1}
                header={GRID1_APPR_HEADER}
                height="34rem"
                width="100%"
                pageFilter={15}
                doubleClick={(v) => {
                  openModal({
                    array: [
                      {
                        id: "WORK_HR_DETAIL",
                        name: "세부내역",
                        param: {
                          REQ_DATE: String(v?.["REQ_DATE"] || "").replaceAll(
                            "-",
                            "",
                          ),
                          USER_SID: v?.["USER_SID"] || 0,
                          SEQ: v?.["SEQ"] || 0,
                        },
                      },
                    ],
                  });
                }}
                onClick={async (r) => {
                  setGrid1Select(r);
                  return false;
                }}
                rightMenu={[
                  { key: "HOLD_DOC", value: "서류확인" },
                  { key: "CAPS", value: "캡스확인" },
                ]}
                rightClick={(k, r) => {
                  if (k === "HOLD_DOC" && r !== undefined) {
                    holdDocClick({ r: r, type: "ALL" });
                  }
                  if (k === "CAPS") {
                    if (r?.["DETAIL_STATUS"] === "C") {
                      sendErr("검토완료상태에서는 캡스 수정이 불가능합니다.");
                    } else {
                      openModal({
                        array: [
                          {
                            id: "WORK_HR_CAPS",
                            name: "캡스조회",
                            param: {
                              ADD_DAY: r?.["ADD_DAY"] || "0",
                              USER_ID: r?.["USER_ID"] || "",
                              DATE: r?.["REQ_DATE"] || "",
                              CAPS_START_TIME: r?.["CAPS_START_TIME"] || "XXXX",
                              CAPS_END_TIME: r?.["CAPS_END_TIME"] || "XXXX",
                              USER_SID: r?.["USER_SID"] || 0,
                              SEQ: r?.["SEQ"] || 0,
                            },
                          },
                        ],
                      });
                    }
                  }
                }}
                batch={true}
                ref={grid1Ref}
              />
            </div>
          </CommonContainer>
        </div>
      </div>
    );
  },
);

const NIGHT_GRID1_HEADER: TableHeaderType[] = [
  { key: "CHK", value: "", w: "3rem" },
  { key: "SCH_DATE", value: "날짜", w: "6rem" },
  { key: "SEQ", value: "순번", w: "3rem" },
  {
    key: "USER_NAME",
    value: "이름",
    w: "5rem",
    sum: 0,
  },
  { key: "SCH_NAME", value: "스케줄", w: "7rem" },
  { key: "REQ_TIME", value: "시간외근무", w: "7rem" },
  { key: "CAPS_TIME", value: "캡스정보", w: "7rem" },
  { key: "REGION_NAME", value: "지역", w: "10rem" },
  { key: "DETAIL_REGION", value: "세부지역", w: "6rem" },
  {
    key: "AMOUNT",
    value: "금액(천원)",
    w: "4.5rem",
    type: "NUM",
    sum: 0,
    typeOption: { USABLE_FLAG: "Y" },
  },
  {
    key: "HOLIDAY_FLAG",
    value: "휴일근무",
    w: "4rem",
    sum: 0,
    typeOption: { HOLIDAY_FLAG: "Y", USABLE_FLAG: "Y" },
  },
  {
    key: "CER_FLAG",
    value: "등본여부",
    w: "4rem",
  },
  {
    key: "USABLE_FLAG",
    value: "사용유무",
    w: "4rem",
    sum: 0,
    typeOption: { USABLE_FLAG: "Y" },
  },
  {
    key: "APPROVE_FLAG",
    value: "검토여부",
    w: "4rem",
    sum: 0,
    typeOption: { APPROVE_FLAG: "Y" },
  },
];

const NightList = forwardRef<ReqHandle, SetProp>(
  ({ hrreq, pgmId, deptCode, terminalCode, userName, date, onClick }, ref) => {
    useImperativeHandle(ref, () => ({
      search({ userNameP }) {
        searchClick(userNameP);
      },
    }));

    const [filterSelect, setFilterSelct] = useState("");
    const [grid1, setGrid1] = useState<TableRow[]>([]);
    const grid1Ref = useRef<TableHandle>(null);
    const searchClick = useCallback(
      async (name: string) => {
        const params = new URLSearchParams({
          startDate: date,
          teamCode: deptCode,
          terminalCode: terminalCode,
          userName: name,
          filter: filterSelect,
        });

        sendLoading(true);
        const res = await getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "GET",
          url: `/work/getWorkL010_033?${params.toString()}`,
          pgmId: pgmId,
          sucFlag: true,
        });
        sendLoading(false);
        if (res.ok) {
          if (res?.data?.[0]) {
            setGrid1(res?.data?.[0]);
            return;
          }
        }
        setGrid1([]);
      },
      [deptCode, terminalCode, filterSelect, pgmId],
    );

    const approveClick = useCallback(async () => {
      const tmpObj = grid1Ref.current?.getChk() || {};
      if (Object.keys(tmpObj).length === 0) {
        sendErr("항목을 선택해주세요");
        return;
      }

      const array = Object.values(tmpObj)
        .filter((v) => v?.["USABLE_FLAG"] === "Y")
        .map((v) => ({
          year: v?.["YEAR"] || "",
          mon: v?.["MON"] || "",
          day: v?.["DAY"] || "",
          seq: v?.["SEQ"] !== undefined ? v?.["SEQ"] : 0,
          userSid: v?.["USER_SID"] || 0,
        }));

      const map = new Map();
      map.set("array", array);
      map.set("type", "B");
      sendLoading(true);
      const res = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "POST",
        url: `/work/setWorkM010_017`,
        pgmId: pgmId,
        params: map,
        sucFlag: true,
      });
      sendLoading(false);

      if (res.ok) {
        await searchClick(userName);
      }
    }, [grid1Ref, userName]);

    const cancelClick = useCallback(async () => {
      const tmpObj = grid1Ref.current?.getChk() || {};
      if (Object.keys(tmpObj).length === 0) {
        sendErr("항목을 선택해주세요");
        return;
      }

      const array = Object.values(tmpObj)
        .filter((v) => v?.["USABLE_FLAG"] === "Y")
        .map((v) => ({
          year: v?.["YEAR"] || "",
          mon: v?.["MON"] || "",
          day: v?.["DAY"] || "",
          seq: v?.["SEQ"] !== undefined ? v?.["SEQ"] : 0,
          userSid: v?.["USER_SID"] || 0,
        }));

      const map = new Map();
      map.set("array", array);
      map.set("type", "B");
      sendLoading(true);
      const res = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "POST",
        url: `/work/setWorkM010_026`,
        pgmId: pgmId,
        params: map,
        sucFlag: true,
      });
      sendLoading(false);

      if (res.ok) {
        await searchClick(userName);
      }
    }, [grid1Ref, userName]);

    const holdDocClick = useCallback(
      async ({ r, type }: { r: TableRow; type: string }) => {
        const map = new Map();
        map.set("year", r?.["YEAR"] || "");
        map.set("mon", r?.["MON"] || "");
        map.set("day", r?.["DAY"] || "");
        map.set("seq", r?.["SEQ"] || "0");
        map.set("userSid", r?.["USER_SID"] || "0");
        map.set("imgType", type);
        sendLoading(true);
        const ret = await getApi<TableRow[]>({
          baseUrl: "INFRA",
          method: "POST",
          url: `/work/setWorkM010_042`,
          pgmId: pgmId,
          sucFlag: true,
          params: map,
        });
        sendLoading(false);
        if (ret.ok) {
          if (ret.data) {
            const tmpArray = ret.data.map((v) => ({
              type: v?.["mime"] === "application/pdf" ? "PDF" : "IMG",
              data: base64ToPdfUrl(v?.["data"], v?.["mime"]),
              subject: v?.["remark"] || "",
            }));

            openModal({
              array: [
                {
                  id: "MSITP010",
                  name: "Print",
                  param: {
                    files: tmpArray,
                  },
                },
              ],
            });
          }
        }
      },
      [],
    );

    return (
      <div className="flex flex-col gap-2">
        <CommonContainer
          title="심야교통비 목록"
          childrenTitle={
            <div className="grid grid-cols-[0.9fr_0.4fr_0.4fr] items-center gap-2 px-[1%]">
              <div className="mainInput">
                <CommonDropDown
                  onClick={(v) => {
                    setFilterSelct(v?.["CODE_CODE"] || "");
                  }}
                  inputKey={{
                    key: "CODE_CODE",
                    showKey: "0",
                    value: filterSelect,
                  }}
                  id="filter"
                  dropHeight="10rem"
                  header={commonHeader2}
                  data={[
                    { CODE_CODE: "", CODE_NAME: "-" },
                    { CODE_CODE: "A", CODE_NAME: "확정" },
                    { CODE_CODE: "B", CODE_NAME: "검토완료" },
                  ]}
                  title="필터"
                  labelW="30%"
                />
              </div>
              <div className="mainInput">
                <BtnCust
                  txt="검토완료"
                  type="SAVE"
                  onClick={() => {
                    approveClick();
                  }}
                />
              </div>
              <div className="mainInput">
                <BtnCust
                  txt="검토취소"
                  type="DELETE"
                  onClick={() => {
                    cancelClick();
                  }}
                />
              </div>
            </div>
          }>
          <TableCust2
            body={grid1}
            header={NIGHT_GRID1_HEADER}
            height="35rem"
            width="100%"
            batch={true}
            doubleClick={(v) => {
              onClick?.(v);
            }}
            rightMenu={[{ key: "HOLD_DOC", value: "등본확인" }]}
            rightClick={(k, r) => {
              if (k === "HOLD_DOC" && r !== undefined) {
                holdDocClick({ r: r, type: "NGCER" });
              }
            }}
            ref={grid1Ref}
            onRowPrepared={(r, i) => {
              var tmp: RowPrepType = {};
              if (r?.["USABLE_FLAG"] === "N") {
                tmp = { lines: "bg-[#F47378]" };
              }
              if (r?.["APPROVE_FLAG"] === "Y") {
                tmp = { lines: "bg-[#C8EFD4]" };
              }
              return tmp;
            }}
          />
        </CommonContainer>
      </div>
    );
  },
);

type SelectType = "DAY" | "USER";

type Selection = Record<SelectType, Set<string>>;

const cellClass = `min-w-0 flex items-center justify-center border-r border-b border-slate-300`;
const cellClassB =
  "min-w-0 flex items-center justify-center border-r border-b-2 border-r-slate-300 border-b-slate-500";
const headerCellClass = `${cellClass} font-bold text-xs`;

const summary = [
  { key: "HOLIDAY", title: "휴무", sub: "일수" },
  { key: "HOLIDAY_USE", title: "사용", sub: "휴무" },
  { key: "HOLIDAY_MINUS", title: "잔여", sub: "휴무" },
  { key: "NEXT_HOLIDAY_MINUS", title: "이월", sub: "반영" },
  { key: "ANN_DAY", title: "사용", sub: "연차" },
] as const;

type SortKey = (typeof summary)[number]["key"];

type SummarySort = {
  key: SortKey;
  direction: "ASC" | "DESC";
};

const isTypeMatch = (dropSelect: string, type: unknown) => {
  switch (dropSelect) {
    case "A":
      return type === "F";

    case "B":
      return type === "C";

    case "C":
      return type === "F" || type === "C";

    default:
      return false;
  }
};

const BeSchList = forwardRef<ReqHandle, SetProp>(
  ({ hrreq, pgmId, deptCode, terminalCode, userName, date, onClick }, ref) => {
    const [grid1, setGrid1] = useState<TableRow[]>([]);
    const [grid2, setGrid2] = useState<TableRow[]>([]);
    const [grid3, setGrid3] = useState<TableRow[]>([]);
    const [page, setPage] = useState(1);
    const [nameFilter, setNameFilter] = useState("");
    const [sort, setSort] = useState<SummarySort | null>(null);
    const [time, setTime] = useState("");

    const [pageSize, setPageSize] = useState(10);
    const pageGroupSize = 10;

    const [selection, setSelection] = useState<Selection>({
      DAY: new Set(),
      USER: new Set(),
    });

    const [hoverCell, setHoverCell] = useState<{
      userSid: string;
      row: number;
      col: number;
    } | null>(null);

    const [showSelectedOnly, setShowSelectedOnly] = useState(false);
    const [dropSelect, setDropSelect] = useState("C");

    useImperativeHandle(ref, () => ({
      search({ userNameP }) {
        setNameFilter(String(userNameP ?? userName ?? ""));
        setPage(1);
        setSort(null);
        searchClick();
      },
      nameSend({ userNameP }) {
        setNameFilter(String(userNameP ?? ""));
        setPage(1);
      },
      timeSend(time) {
        setTime(time);
      },
      flagSend(flag) {
        setShowSelectedOnly(flag);
        setPage(1);
        setSort(null);
      },
      dropSend(select) {
        if (select === "C") {
          setPageSize(10);
        } else {
          setPageSize(20);
        }
        setDropSelect(select);
        setPage(1);
        setSort(null);
      },
    }));

    const getHoverShadow = (userSid: string, row: number, col: number) => {
      const isRowHover =
        hoverCell?.userSid === userSid && hoverCell?.row === row;

      const isColHover = hoverCell?.col === col;

      if (isRowHover && isColHover) {
        return "inset 0 0 0 100px rgba(59, 100, 170, 0.30)";
      }

      if (isRowHover || isColHover) {
        return "inset 0 0 0 100px rgba(59, 100, 170, 0.10)";
      }

      return undefined;
    };

    // 이름 필터링
    const filteredGrid2 = useMemo(() => {
      const keyword = nameFilter.trim().toLowerCase();

      return grid2.filter((v) => {
        if (!isTypeMatch(dropSelect, v.TYPE)) {
          return false;
        }

        const nameMatch =
          keyword !== "" &&
          String(v.USER_NAME ?? "")
            .toLowerCase()
            .includes(keyword);

        const userSelected = selection.USER.has(String(v.USER_SID));

        if (showSelectedOnly) {
          if (selection.USER.size === 0) {
            return !keyword || nameMatch;
          }

          return userSelected || nameMatch;
        }

        return !keyword || nameMatch;
      });
    }, [grid2, nameFilter, selection.USER, showSelectedOnly, dropSelect]);

    // 집계 항목 정렬: 필터링한 전체 목록을 정렬한 후 페이지 분할
    const sortedGrid2 = useMemo(() => {
      const userMap = new Map<string, TableRow[]>();

      for (const row of filteredGrid2) {
        const key = String(row.USER_SID);

        if (!userMap.has(key)) {
          userMap.set(key, []);
        }

        userMap.get(key)!.push(row);
      }

      const users = Array.from(userMap.values());

      // 예정(F) → 최신(C) 순서로 정렬
      users.forEach((rows) => {
        rows.sort((a, b) => {
          const aOrder = a.TYPE === "F" ? 0 : 1;
          const bOrder = b.TYPE === "F" ? 0 : 1;

          return aOrder - bOrder;
        });
      });

      if (!sort) return users;

      const { key, direction } = sort;
      const sign = direction === "ASC" ? 1 : -1;

      const getNumber = (value: unknown): number => {
        const num = Number(value ?? 0);
        return Number.isFinite(num) ? num : 0;
      };

      return users.sort((a, b) => {
        // 전체 비교 시 최신 데이터를 기준으로 정렬
        const rowA = a.find((v) => v.TYPE === "C") ?? a[0];
        const rowB = b.find((v) => v.TYPE === "C") ?? b[0];

        return (getNumber(rowA[key]) - getNumber(rowB[key])) * sign;
      });
    }, [filteredGrid2, sort]);

    // 전체 페이지 수 및 현재 페이지 보정
    const totalPage = Math.max(1, Math.ceil(sortedGrid2.length / pageSize));
    const currentPage = Math.min(page, totalPage);

    // 페이지 그룹 계산
    const startPage =
      Math.floor((currentPage - 1) / pageGroupSize) * pageGroupSize + 1;

    const endPage = Math.min(startPage + pageGroupSize - 1, totalPage);

    const pageNumbers = Array.from(
      { length: endPage - startPage + 1 },
      (_, i) => startPage + i,
    );

    // 필터/선택 변경으로 페이지가 줄어들면 현재 페이지 보정
    useEffect(() => {
      setPage((prev) => Math.min(prev, totalPage));
    }, [totalPage]);

    // 현재 페이지 데이터
    const pageGrid2 = useMemo(() => {
      const start = (currentPage - 1) * pageSize;

      return sortedGrid2.slice(start, start + pageSize);
    }, [sortedGrid2, currentPage]);

    // 1. 날짜별 표시 정보 생성
    const calendar = useMemo(() => {
      return grid1.map((v) => {
        const day = Number(v.CALENDAR_DATE);
        const week = Number(v.WEEK_DAY);
        const isSaturday = week === 7;
        const isHoliday = week === 1 || Boolean(v.HOLIDAY_CODE);

        return {
          day,
          week,
          weekName: String(v.WEEK_DAY_STR ?? ""),
          headerColor: isSaturday
            ? "text-blue-300"
            : isHoliday
              ? "text-red-300"
              : "text-slate-100",
          bodyColor: isSaturday ? "bg-blue-50" : isHoliday ? "bg-red-50" : "",
        };
      });
    }, [grid1]);

    const filteredCalendar = useMemo(() => {
      if (!showSelectedOnly || selection.DAY.size === 0) {
        return calendar;
      }

      return calendar.filter((v) => selection.DAY.has(String(v.day)));
    }, [calendar, selection.DAY, showSelectedOnly]);

    // 2. 전체 열 구성
    const dayCount = filteredCalendar.length || 31;

    const gridTemplateColumns = `80px 50px repeat(${dayCount}, minmax(0, 1fr)) repeat(${summary.length}, minmax(0, 1.2fr))`;

    // 3. 사용자별, 날짜별 근무 데이터 생성
    const workMap = useMemo(() => {
      const map = new Map<string, TableRow>();

      for (const row of grid3) {
        if (!isTypeMatch(dropSelect, row.TYPE)) {
          continue;
        }

        const key = `${row.USER_SID}_${Number(row.DAY)}_${row.TYPE}`;

        if (!map.has(key)) {
          map.set(key, row);
        }
      }

      return map;
    }, [grid3, dropSelect]);
    const searchClick = useCallback(async () => {
      if (!deptCode) {
        sendErr("부서를 선택해주세요");
        return;
      }

      const map = new Map<string, any>();
      map.set("type", "BFSCH");
      map.set("reqFlag", "");
      map.set("deptCode", deptCode || "");
      map.set("terminalCode", terminalCode || "");
      map.set("date", date);
      map.set("userName", userName || "");
      map.set("otFlag", "N");

      sendLoading(true);

      const ret = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "POST",
        url: `/work/getWorkL010_008`,
        pgmId: pgmId,
        sucFlag: true,
        params: map,
      });

      sendLoading(false);

      if (ret.ok) {
        setGrid1(ret.data?.[0] ?? []);
        setGrid2(ret.data?.[1] ?? []);
        setGrid3(ret.data?.[2] ?? []);
        setPage(1);
      }
    }, [deptCode, userName, terminalCode, date, pgmId]);

    const isSelected = (type: SelectType, value: string) => {
      return selection[type].has(value);
    };

    const changePage = (nextPage: number) => {
      if (nextPage < 1 || nextPage > totalPage || nextPage === currentPage)
        return;

      setPage(nextPage);
    };

    const changeSort = (key: SortKey) => {
      setSort((prev) => ({
        key,
        direction:
          prev?.key === key && prev.direction === "ASC" ? "DESC" : "ASC",
      }));

      setPage(1);
    };

    const addSelection = (type: SelectType, value: string) => {
      setSelection((prev) => ({
        ...prev,
        [type]: new Set([...prev[type], value]),
      }));
    };

    const removeSelection = (type: SelectType, value: string) => {
      setSelection((prev) => {
        const next = new Set(prev[type]);

        next.delete(value);

        return {
          ...prev,
          [type]: next,
        };
      });
    };

    const handleClick = () => {
      setSelection((prev) => ({
        ...prev,
        DAY: new Set<string>(),
      }));
    };

    const isBetween = (
      start: string | undefined,
      end: string | undefined,
      time: string,
      baseDate: string,
      addDay: number = 0,
      targetDate: string = baseDate,
    ): boolean => {
      if (!start || !end || !time) return false;

      const startDateTime = moment(baseDate + start, "YYYYMMDDHHmm", true);

      const endDateTime = moment(baseDate + end, "YYYYMMDDHHmm", true).add(
        addDay,
        "days",
      );

      const targetDateTime = moment(targetDate + time, "YYYYMMDDHHmm", true);

      if (
        !startDateTime.isValid() ||
        !endDateTime.isValid() ||
        !targetDateTime.isValid()
      )
        return false;

      return targetDateTime.isBetween(
        startDateTime,
        endDateTime,
        undefined,
        "[]",
      );
    };

    return (
      <div className="flex h-full w-full min-w-0 min-h-0 flex-col overflow-hidden rounded-md border border-slate-300">
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* 헤더 */}
          <div className="sticky top-0 z-30 bg-[#1F2A44]">
            <div
              className="grid"
              style={{
                gridTemplateColumns,
                gridTemplateRows: "25px 25px",
              }}>
              {/* 일자 */}
              <div
                onClick={handleClick}
                className={`${headerCellClass} text-slate-100 cursor-pointer hover:bg-slate-600 select-none`}
                style={{ gridColumn: 1, gridRow: 1 }}
                title="일자 선택 초기화">
                일자
              </div>

              {/* 성명 */}
              <div
                onClick={() =>
                  setSelection((prev) => ({
                    ...prev,
                    USER: new Set<string>([]),
                  }))
                }
                className={`${headerCellClass} text-slate-100 cursor-pointer hover:bg-slate-600 select-none`}
                style={{ gridColumn: 1, gridRow: 2 }}
                title="성명 선택 초기화">
                성명
              </div>

              <div
                className={`${headerCellClass} text-slate-100 `}
                style={{ gridColumn: 2, gridRow: "1 / span 2" }}>
                구분
              </div>

              {/* 날짜 및 요일 */}
              {filteredCalendar.map((v, i) => {
                const tmp = String(v.day);
                const selected = isSelected("DAY", tmp);

                return (
                  <React.Fragment key={v.day}>
                    <div
                      onClick={(e) => {
                        e.preventDefault();
                        if (selected) {
                          removeSelection("DAY", tmp);
                        } else {
                          addSelection("DAY", tmp);
                        }
                      }}
                      className={`${headerCellClass} cursor-cell ${v.headerColor} select-none ${
                        selected ? "bg-blue-600" : ""
                      }`}
                      style={{
                        gridColumn: i + 3,
                        gridRow: 1, // 요일은 2
                        boxShadow:
                          hoverCell?.col === i + 3
                            ? "inset 0 0 0 100px rgba(255, 255, 255, 0.18)"
                            : undefined,
                      }}>
                      {v.day}
                    </div>

                    <div
                      className={`${headerCellClass} ${v.headerColor} ${
                        selected ? "bg-blue-600" : ""
                      }`}
                      style={{
                        gridColumn: i + 3,
                        gridRow: 2,
                      }}>
                      {v.weekName}
                    </div>
                  </React.Fragment>
                );
              })}

              {/* 집계 헤더: 클릭 시 ASC / DESC 정렬 */}
              {summary.map((v, i) => {
                const active = sort?.key === v.key;

                return (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => changeSort(v.key)}
                    className={`${headerCellClass} cursor-pointer select-none text-center leading-tight transition-colors ${
                      active ? "bg-blue-600" : "hover:bg-slate-600"
                    }`}
                    style={{
                      gridColumn: i + dayCount + 3,
                      gridRow: "1 / span 2",
                      boxShadow:
                        hoverCell?.col === i + dayCount + 3
                          ? "inset 0 0 0 100px rgba(255, 255, 255, 0.18)"
                          : undefined,
                    }}
                    title={`${v.title}${v.sub} 정렬`}
                    aria-label={`${v.title}${v.sub} ${
                      active && sort?.direction === "ASC"
                        ? "내림차순"
                        : "오름차순"
                    } 정렬`}>
                    <span className="flex min-w-0 flex-col items-center justify-center text-slate-100">
                      <span>{v.title}</span>
                      <span className="flex items-center gap-0.5">
                        {v.sub}
                        {active && (
                          <span
                            className="text-[9px] text-yellow-300"
                            aria-hidden="true">
                            {sort?.direction === "ASC" ? "▲" : "▼"}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 근무표 BODY */}
          {pageGrid2.map((rows) => {
            const user = rows[0];
            const tmp = String(user.USER_SID);
            const selected = isSelected("USER", tmp);

            return (
              <div
                key={tmp}
                onMouseLeave={() => setHoverCell(null)}
                className="grid text-xs text-slate-700 select-none"
                style={{
                  gridTemplateColumns,
                  gridTemplateRows: `repeat(${rows.length}, 32px)`,
                }}>
                {/* 성명 - 사용자별 셀 병합 */}
                <div
                  onClick={(e) => {
                    e.preventDefault();

                    if (selected) {
                      removeSelection("USER", tmp);
                    } else {
                      addSelection("USER", tmp);
                    }
                  }}
                  className={`${dropSelect === "C" ? cellClassB : cellClass} cursor-cell select-none font-medium ${
                    selected ? "bg-blue-200" : "bg-white"
                  }`}
                  style={{
                    gridColumn: 1,
                    gridRow: `1 / span ${rows.length}`,
                    boxShadow:
                      hoverCell?.userSid === tmp
                        ? "inset 0 0 0 100px rgba(59, 100, 170, 0.10)"
                        : undefined,
                  }}>
                  {String(user.USER_NAME ?? "")}
                </div>

                {rows.map((row, rowIndex) => {
                  const isFuture = row.TYPE === "F";
                  const mainTeam = row?.TEAM_CODE ?? "";
                  return (
                    <React.Fragment key={`${row.TYPE}_${rowIndex}`}>
                      {/* 구분 */}
                      <div
                        className={`${dropSelect === "C" ? (isFuture ? cellClass : cellClassB) : cellClass} font-semibold ${
                          isFuture
                            ? "bg-blue-50 text-blue-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                        style={{
                          gridColumn: 2,
                          gridRow: rowIndex + 1,
                          boxShadow: getHoverShadow(
                            String(row.USER_SID),
                            rowIndex,
                            2,
                          ),
                        }}>
                        {isFuture ? "예정" : "최신"}
                      </div>

                      {/* 일자별 근무코드 */}
                      {filteredCalendar.map((v, dayIndex) => {
                        const work = workMap.get(
                          `${row.USER_SID}_${v.day}_${row.TYPE}`,
                        );

                        const workName = String(work?.WORK_NAME ?? "");
                        const subTeam = work?.TEAM_CODE ?? "";

                        const teamFlag =
                          subTeam !== "" && mainTeam !== subTeam ? false : true;

                        const timeValid = isBetween(
                          work?.VALUE2_CHAR ?? "",
                          work?.VALUE3_CHAR ?? "",
                          time,
                          work?.NOW ?? "",
                          work?.VALUE1_NUMBER ?? 0,
                        );

                        return (
                          <div
                            key={v.day}
                            onMouseEnter={() =>
                              setHoverCell({
                                userSid: String(row.USER_SID),
                                row: rowIndex,
                                col: dayIndex + 3,
                              })
                            }
                            onClick={(e) => {
                              e.preventDefault();

                              if (!work || Object.keys(work).length === 0) {
                                sendErr("세부내역이 없습니다.");
                                return;
                              }
                              openModal({
                                array: [
                                  {
                                    id: "WORK_HR_DETAIL",
                                    name: "세부내역",
                                    param: {
                                      REQ_DATE: work?.NOW ?? "",
                                      USER_SID: row.USER_SID,
                                    },
                                  },
                                ],
                              });
                            }}
                            className={`${dropSelect === "C" ? (isFuture ? cellClass : cellClassB) : cellClass} cursor-cell select-none
                          
                    ${timeValid ? "bg-[#FFF4CC]" : teamFlag ? "" : "bg-gray-200"}
                    ${work?.APPROVE_FLAG === "Y" ? "text-[#0070C0]" : ""} 
                    ${work?.TIME_FLAG === "Y" ? "font-[1000]" : ""}
                  `}
                            style={{
                              gridColumn: dayIndex + 3,
                              gridRow: rowIndex + 1,
                              boxShadow: getHoverShadow(
                                String(row.USER_SID),
                                rowIndex,
                                dayIndex + 3,
                              ),
                            }}>
                            {workName}
                          </div>
                        );
                      })}

                      {/* 휴무 및 연차 집계 */}
                      {summary.map((v, summaryIndex) => (
                        <div
                          key={v.key}
                          onMouseEnter={() =>
                            setHoverCell({
                              userSid: String(row.USER_SID),
                              row: rowIndex,
                              col: dayCount + summaryIndex + 3,
                            })
                          }
                          className={`
      ${dropSelect === "C" ? (isFuture ? cellClass : cellClassB) : cellClass}
      bg-[#EEF3F8] font-medium tabular-nums
    `}
                          style={{
                            gridColumn: dayCount + summaryIndex + 3,
                            gridRow: rowIndex + 1,
                            boxShadow: getHoverShadow(
                              String(row.USER_SID),
                              rowIndex,
                              dayCount + summaryIndex + 3,
                            ),
                          }}>
                          {String(row[v.key] ?? 0)}
                        </div>
                      ))}
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* 페이지 이동 영역 */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-t border-slate-300 bg-white px-3 py-2">
          {/* 조회 인원 */}
          <div className="shrink-0 whitespace-nowrap text-xs text-slate-600">
            전체{" "}
            <span className="font-bold text-blue-600">
              {sortedGrid2.length.toLocaleString()}
            </span>
            명
            {nameFilter && (
              <span className="ml-2">
                (전체 인원:
                {new Set(
                  grid2.map((v) => String(v.USER_SID)),
                ).size.toLocaleString()}
                명)
              </span>
            )}
          </div>

          {/* 페이지 버튼 */}
          <div className="flex shrink-0 items-center gap-1">
            {/* 이전 페이지 그룹 */}
            <button
              type="button"
              disabled={startPage === 1}
              onClick={() => changePage(startPage - pageGroupSize)}
              className="h-7 shrink-0 whitespace-nowrap rounded border border-slate-300 px-2 text-xs hover:bg-slate-100 disabled:opacity-30">
              이전
            </button>

            {/* 현재 페이지 그룹 */}
            {pageNumbers.map((pageNo) => (
              <button
                key={pageNo}
                type="button"
                onClick={() => changePage(pageNo)}
                className={`h-7 min-w-7 shrink-0 rounded px-1 text-xs transition-colors ${
                  currentPage === pageNo
                    ? "bg-[#1F2A44] font-bold text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}>
                {pageNo}
              </button>
            ))}

            {/* 다음 페이지 그룹 */}
            <button
              type="button"
              disabled={endPage === totalPage}
              onClick={() => changePage(endPage + 1)}
              className="h-7 shrink-0 whitespace-nowrap rounded border border-slate-300 px-2 text-xs hover:bg-slate-100 disabled:opacity-30">
              다음
            </button>
          </div>

          {/* 현재 페이지 */}
          <div className="shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-500">
            {currentPage} / {totalPage}
          </div>
        </div>
      </div>
    );
  },
);

const yearSummary = [
  {
    key: "ANN_DAY",
    title: "사용연차",
    header: "bg-[#263B59]",
    body: "bg-blue-50/60",
    text: "text-blue-700",
  },

  {
    key: "NOPAY_COUNT",
    title: "무급일수",
    header: "bg-[#70513B]",
    body: "bg-orange-50/60",
    text: "text-orange-700",
  },
  {
    key: "PAY_COUNT",
    title: "유급일수",
    header: "bg-[#51466B]",
    body: "bg-violet-50/60",
    text: "text-violet-700",
  },
  {
    key: "HOLIDAY_USE",
    title: "사용휴무",
    header: "bg-[#28504C]",
    body: "bg-emerald-50/60",
    text: "text-emerald-700",
  },
  {
    key: "SCH_COM_COUNT",
    title: "검토일수",
    header: "bg-[#475569]",
    body: "bg-slate-50",
    text: "text-slate-700",
  },
] as const;

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const PAGE_SIZE = 20;
const PAGE_GROUP_SIZE = 10;

const NAME_WIDTH = 80;
const CELL_WIDTH = 24;

const grid1Template = `${NAME_WIDTH}px repeat(
  ${yearSummary.length * 12}, minmax(${CELL_WIDTH}px, 1fr)
)`;

const YearList = forwardRef<ReqHandle, SetProp>(
  ({ hrreq, pgmId, deptCode, terminalCode, userName, date, onClick }, ref) => {
    const [grid1, setGrid1] = useState<TableRow[]>([]);
    const [page, setPage] = useState(1);
    const [hoverCell, setHoverCell] = useState<{
      row: number;
      col: string;
    } | null>(null);

    // ==============================
    // 페이지네이션
    // ==============================

    const totalCount = grid1.length;

    const totalPage = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

    const currentGroup = Math.floor((page - 1) / PAGE_GROUP_SIZE);

    const startPage = currentGroup * PAGE_GROUP_SIZE + 1;

    const endPage = Math.min(startPage + PAGE_GROUP_SIZE - 1, totalPage);

    const pageNumbers = Array.from(
      { length: endPage - startPage + 1 },
      (_, i) => startPage + i,
    );

    const filterGrid = useMemo(() => {
      if (!userName) return grid1;
      const keyword = userName.trim().toLowerCase();
      return grid1.filter((v) =>
        String(v.USER_NAME ?? "")
          .toLowerCase()
          .includes(keyword),
      );
    }, [userName, grid1]);
    const pageGrid = filterGrid.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const movePage = (nextPage: number) => {
      setPage(Math.max(1, Math.min(nextPage, totalPage)));
    };

    // ==============================
    // 조회
    // ==============================

    const searchClick = useCallback(async () => {
      if (!deptCode) {
        sendErr("부서를 선택해주세요");
        return;
      }

      const map = new Map<string, any>();

      map.set("type", "ANNSUM");
      map.set("reqFlag", "");
      map.set("deptCode", deptCode || "");
      map.set("terminalCode", terminalCode || "");
      map.set("date", date);
      map.set("userName", "");

      sendLoading(true);

      try {
        const ret = await getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "POST",
          url: `/work/getWorkL010_008`,
          pgmId: pgmId,
          sucFlag: true,
          params: map,
        });

        if (ret.ok) {
          setGrid1(ret.data?.[0] ?? []);
          setPage(1);
        }
      } finally {
        sendLoading(false);
      }
    }, [deptCode, terminalCode, date, pgmId]);

    useImperativeHandle(
      ref,
      () => ({
        search() {
          searchClick();
        },
      }),
      [searchClick],
    );

    // ==============================
    // UI
    // ==============================

    return (
      <div className="flex min-w-0 flex-col rounded-lg border border-slate-300 bg-white text-xs">
        {/* 상단 제목 */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="h-4 w-1 rounded-full bg-[#1F2A44]" />

            <span className="text-sm font-bold text-[#1F2A44]">
              연간 근태현황
            </span>

            <span className="font-medium text-slate-500">
              {String(date ?? "").slice(0, 4)}년
            </span>
          </div>

          <div className="text-slate-500">
            총{" "}
            <span className="font-bold text-[#1F2A44]">
              {totalCount.toLocaleString()}
            </span>
            명
          </div>
        </div>

        {/* 테이블 스크롤 영역 */}
        <div
          className="relative max-h-[calc(100vh-280px)] overflow-auto"
          onMouseLeave={() => setHoverCell(null)}>
          <div
            style={{
              minWidth: NAME_WIDTH + yearSummary.length * 12 * CELL_WIDTH,
            }}>
            {/* 고정 헤더 */}
            <div className="sticky top-0 z-30">
              {/* 1단 헤더 - 항목명 */}
              <div
                className="grid text-white"
                style={{ gridTemplateColumns: grid1Template }}>
                <div className="sticky left-0 z-40 flex h-9 items-center justify-center border-b border-r border-white/20 bg-[#1F2A44] font-semibold">
                  구분
                </div>

                {yearSummary.map((v) => (
                  <div
                    key={v.key}
                    style={{ gridColumn: "span 12" }}
                    className={`
                      flex h-9 items-center justify-center
                      border-b border-r border-white/20
                      font-semibold tracking-wide
                      ${v.header}
                    `}>
                    {v.title}
                  </div>
                ))}
              </div>

              {/* 2단 헤더 - 월 */}
              <div
                className="grid bg-slate-200 font-semibold text-slate-700"
                style={{ gridTemplateColumns: grid1Template }}>
                <div className="sticky left-0 z-40 flex h-8 items-center justify-center border-b border-r border-slate-300 bg-[#E2E8F0]">
                  성명
                </div>

                {yearSummary.map((yv) =>
                  MONTHS.map((month) => (
                    <div
                      key={`${yv.key}_${month}`}
                      className={`
                        flex h-8 items-center justify-center
                        border-b border-r border-slate-300
                        ${
                          hoverCell?.col === `${yv.key}_${month}`
                            ? "bg-slate-300"
                            : "bg-slate-200"
                        }
                        ${month === 12 ? "border-r-2 border-r-slate-400" : ""}
                      `}>
                      {month}
                    </div>
                  )),
                )}
              </div>
            </div>

            {/* 데이터 영역 */}
            {pageGrid.map((v, i) => (
              <div
                key={String(v.USER_SID ?? i)}
                className="group grid"
                style={{ gridTemplateColumns: grid1Template }}>
                {/* 성명 고정 컬럼 */}
                <div
                  className={`
                    sticky left-0 z-10 flex h-8
                    items-center justify-center
                    border-b border-r border-slate-300
                    font-semibold text-[#1F2A44]
              ${
                hoverCell?.row === i
                  ? "bg-[#E2EAF5]"
                  : i % 2 === 0
                    ? "bg-white"
                    : "bg-slate-100"
              }
                  `}
                  onMouseLeave={() => setHoverCell(null)}>
                  {v.USER_NAME ?? ""}
                </div>

                {/* 월별 집계 데이터 */}
                {yearSummary.map((yv) =>
                  MONTHS.map((month) => {
                    const colKey = `${yv.key}_${month}`;
                    const sumValue = v?.[`${month}_${yv.key}`] ?? 0;

                    const isZero = Number(sumValue) === 0;

                    // 동일한 가로 행
                    const isRowHover = hoverCell?.row === i;

                    // 동일한 세로 열
                    const isColHover = hoverCell?.col === colKey;

                    // 마우스가 위치한 셀
                    const isCellHover = isRowHover && isColHover;

                    return (
                      <div
                        key={colKey}
                        onMouseEnter={() =>
                          setHoverCell({
                            row: i,
                            col: colKey,
                          })
                        }
                        onClick={(e) => {
                          e.preventDefault();

                          onClick?.({
                            USER_NAME: v.USER_NAME ?? "",
                            DATE: v.YEAR + String(month).padStart(2, "0"),
                          });
                        }}
                        className={`
              flex h-8 items-center justify-center
              border-b border-r border-slate-200
              tabular-nums text-[11px]
              cursor-pointer

              ${
                isCellHover
                  ? "bg-[#A5BCD9]"
                  : isRowHover || isColHover
                    ? "bg-[#E2EAF5]"
                    : yv.body
              }

              ${
                isCellHover
                  ? "font-extrabold text-[#1F2A44]"
                  : isZero
                    ? "font-normal text-slate-300"
                    : `font-extrabold ${yv.text}`
              }

              ${month === 12 ? "border-r-2 border-r-slate-400" : ""}
            `}>
                        {sumValue}
                      </div>
                    );
                  }),
                )}
              </div>
            ))}
          </div>

          {/* 조회 데이터 없음 */}
          {totalCount === 0 && (
            <div className="sticky left-0 flex h-48 w-full items-center justify-center text-sm text-slate-400">
              조회된 데이터가 없습니다.
            </div>
          )}
        </div>

        {/* 페이지네이션 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3">
          {/* 현재 표시 범위 */}
          <div className="text-slate-500">
            <span className="font-semibold text-slate-700">
              {totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
              {" - "}
              {Math.min(page * PAGE_SIZE, totalCount)}
            </span>
            {" / "}
            {totalCount.toLocaleString()}명
          </div>

          {/* 페이지 버튼 */}
          <div className="flex items-center gap-1">
            {/* 이전 페이지 그룹 */}
            <button
              type="button"
              title="이전 페이지 그룹"
              disabled={startPage === 1}
              onClick={() => movePage(startPage - 1)}
              className="h-7 w-7 rounded border border-slate-300 bg-white font-bold text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-30">
              «
            </button>

            {/* 이전 페이지 */}
            <button
              type="button"
              title="이전 페이지"
              disabled={page === 1}
              onClick={() => movePage(page - 1)}
              className="h-7 w-7 rounded border border-slate-300 bg-white font-bold text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-30">
              ‹
            </button>

            {/* 페이지 번호 */}
            {pageNumbers.map((p) => (
              <button
                type="button"
                key={p}
                aria-current={p === page ? "page" : undefined}
                onClick={() => movePage(p)}
                className={`
                  h-7 min-w-7 rounded border px-1.5
                  font-semibold transition-colors
                  ${
                    p === page
                      ? "border-[#1F2A44] bg-[#1F2A44] text-white shadow-sm"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-200"
                  }
                `}>
                {p}
              </button>
            ))}

            {/* 다음 페이지 */}
            <button
              type="button"
              title="다음 페이지"
              disabled={page === totalPage}
              onClick={() => movePage(page + 1)}
              className="h-7 w-7 rounded border border-slate-300 bg-white font-bold text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-30">
              ›
            </button>

            {/* 다음 페이지 그룹 */}
            <button
              type="button"
              title="다음 페이지 그룹"
              disabled={endPage === totalPage}
              onClick={() => movePage(endPage + 1)}
              className="h-7 w-7 rounded border border-slate-300 bg-white font-bold text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-30">
              »
            </button>
          </div>

          <div className="text-slate-500">
            <span className="font-semibold text-[#1F2A44]">{page}</span>
            {" / "}
            {totalPage} 페이지
          </div>
        </div>
      </div>
    );
  },
);
