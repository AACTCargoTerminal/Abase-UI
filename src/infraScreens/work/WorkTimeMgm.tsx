import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type {
  DefInfraComp,
  PageHandle,
  TableHandle,
  TableHeaderType,
  TableRow,
} from "../../Util/Type";
import { CommonContainer } from "../../comp/Container";
import dayjs from "dayjs";
import {
  CommonDatePicker,
  CommonDropDown,
  CommonMonthDatePicker,
} from "../../comp/DropDown";
import { Btn, BtnCust } from "../../comp/Btn";
import { getApi, openModal, sendErr, sendLoading } from "../../Util/Util";
import { TableCust, TableCust2 } from "../../comp/Table";
import { useSelector } from "react-redux";
import type { RootState } from "../../slices/store";
import { commonHeader2 } from "../../Util/Header";
import { CommonChk } from "../../comp/Input";

const GRID1_HEADER: TableHeaderType[] = [
  { key: "CHK", value: "", w: "2rem" },
  { key: "TIME_DATE", value: "날짜", w: "5rem" },
  { key: "USER_NAME", value: "이름", w: "3rem", sum: 0 },
  { key: "SEQ", value: "순번", w: "2rem" },
  { key: "DETAIL_STATUS", value: "최신상태", w: "6rem" },
  { key: "REQ_START_TIME", value: "시작시간", w: "3rem" },
  { key: "REQ_END_TIME", value: "종료시간", w: "3rem" },
  { key: "CAPS_START_TIME", value: "캡스시작", w: "3rem" },
  { key: "CAPS_END_TIME", value: "캡스종료", w: "3rem" },
  {
    key: "ADD_WORK_HOUR",
    value: "연장근무시간",
    w: "4rem",
    sum: 1,
    type: "DOUBLE",
  },
  {
    key: "NIGHT_WORK_HOUR",
    value: "야간근무시간",
    w: "4rem",
    sum: 1,
    type: "DOUBLE",
  },
  {
    key: "HOLIDAY_WORK_HOUR",
    value: "휴일근무시간",
    w: "4rem",
    sum: 1,
    type: "DOUBLE",
  },
  {
    key: "HOLIDAY_ADD_HOUR",
    value: "휴일연장근무",
    w: "5rem",
    sum: 1,
    type: "DOUBLE",
  },
  { key: "REMARK", value: "사유", w: "10rem" },
];

const WorkTimeMgm = forwardRef<PageHandle, DefInfraComp>(
  ({ outParam, param, pgmId, deviceType }, ref) => {
    const [date, setDate] = useState(dayjs().format("YYYYMMDD"));
    const [monDate, setMonDate] = useState(dayjs().format("YYYYMM"));
    const [grid1, setGrid1] = useState<TableRow[]>([]);
    const [grid1Header, setGrid1Header] =
      useState<TableHeaderType[]>(GRID1_HEADER);
    const [grid1Select, setGrid1Select] = useState<TableRow>({});
    const grid1Ref = useRef<TableHandle | null>(null);
    const userSid = useSelector(
      (state: RootState) => state.user.userInfo?.userSid || 0,
    );
    const [monFlag, setMonFlag] = useState(false);

    useImperativeHandle(ref, () => ({
      onModalPayload(payload: TableRow) {
        if (payload?.["SAVE"]) {
          searchClick();
        }
      },
    }));

    useEffect(() => {
      setGrid1([]);
      const tmp: TableHeaderType[] = GRID1_HEADER.map((v) => {
        const widthMap: Record<string, string> = {
          USER_NAME: "5rem",
          SEQ: "3rem",
          REQ_START_TIME: "5rem",
          REQ_END_TIME: "5rem",
          CAPS_START_TIME: "5rem",
          CAPS_END_TIME: "5rem",
          ADD_WORK_HOUR: "5rem",
          NIGHT_WORK_HOUR: "5rem",
          HOLIDAY_WORK_HOUR: "5rem",
          CHK: "3rem",
          TIME_DATE: "6rem",
        };

        return {
          ...v,
          ...(deviceType === "PC" && widthMap[v.key]
            ? { w: widthMap[v.key] }
            : {}),
        };
      });

      if (monFlag) {
        const index = tmp.findIndex((item) => item.key === "USER_NAME");

        if (index !== -1) {
          tmp.splice(
            index + 1,
            0,
            {
              key: "WORK_TYPE_NAME",
              value: "예정근무",
              w: deviceType === "PC" ? "6rem" : "5rem",
            },
            {
              key: "INS_WORK_TYPE_NAME",
              value: "신청근무",
              w: deviceType === "PC" ? "6rem" : "5rem",
            },
          );
        }
      }

      setGrid1Header(tmp);
    }, [deviceType, monFlag]);

    const searchClick = useCallback(async () => {
      sendLoading(true);
      const res = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/work/getWorkL010_007?date=${monFlag ? monDate : date}&monFlag=${monFlag ? "Y" : "N"}`,
        pgmId: pgmId,
        sucFlag: true,
      });
      sendLoading(false);
      if (res.ok) {
        if (res.data?.[0]) {
          setGrid1(res.data[0]);
          return;
        }
      }
      setGrid1([]);
    }, [date, monDate, monFlag]);

    useEffect(() => {
      if (date) {
        searchClick();
      }
    }, [date]);

    const deleteClick = useCallback(async () => {
      const tmp = grid1Ref.current?.getChk();
      if (tmp) {
        var flag = false;
        var tmpTable: TableRow[] = [];
        Object.values(tmp).forEach((v) => {
          if (v["USER_SID"] !== userSid) {
            flag = true;
            return;
          }
          if (v["CHK"]) {
            tmpTable.push(v);
          }
        });

        if (flag) {
          sendErr("본인계정만 삭제 가능합니다.");
          return;
        }

        if (tmpTable.length === 0) {
          sendErr("체크한 항목이 없습니다.");
          return;
        }
        const sendTmp = tmpTable.map((v) => ({
          date: String(v["TIME_DATE"]).replaceAll("-", ""),
          SEQ: v["SEQ"],
          USER_SID: v["USER_SID"],
        }));

        const map = new Map<string, any>();
        map.set("DEL", sendTmp);
        sendLoading(true);
        const res = await getApi<Record<number, TableRow[]>>({
          baseUrl: "INFRA",
          method: "POST",
          url: `/work/setWorkM010_022?adminFlag=N`,
          pgmId: pgmId,
          params: map,
          sucFlag: true,
        });
        sendLoading(false);
        if (res.ok) {
          searchClick();
        }
      } else {
        sendErr("체크한 항목이 없습니다.");
      }
    }, [grid1Ref.current, monFlag]);

    const manualDown = useCallback(async () => {
      const ret = await getApi<string>({
        baseUrl: "INFRA",
        method: "GET",
        url: `/work/getManual?fileName=USER_MANUAL.pdf`,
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
          a.download = `${dayjs().format("YYYY_MM_DD")}시간 외 근무 메뉴얼.pdf`;

          document.body.appendChild(a);

          a.click();

          a.remove();

          window.URL.revokeObjectURL(url);
        }
      }
    }, []);

    return (
      <div className="px-[1%]">
        <CommonContainer
          title="시간 외 근무"
          deviceType={deviceType}
          childrenTitle={
            <div
              className={`flex w-full items-center justify-between gap-x-1 gap-y-2 ${deviceType === "PC" ? "p-[1%]" : "flex-col"}`}>
              <div
                className={`flex items-center ${deviceType === "PC" ? "gap-3" : "gap-1"}`}>
                <div className="mainInput">
                  <CommonChk
                    id="month"
                    onChange={(v) => setMonFlag(v)}
                    value={monFlag}
                    title="월 설정"
                  />
                </div>
                <div className={`mainInput`}>
                  {monFlag ? (
                    <CommonMonthDatePicker
                      id="monDate"
                      onClick={(v) => setMonDate(v)}
                      value={monDate}
                      title="날짜"
                      arrowNo={false}
                      colSize="20%"
                    />
                  ) : (
                    <CommonDatePicker
                      id="date"
                      onClick={(v) => setDate(v)}
                      value={date}
                      title="날짜"
                      colSize="20%"
                      arrowNo={false}
                    />
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <div className="mainInput">
                  <BtnCust
                    txt="메뉴얼"
                    type="PRINT"
                    deviceType={deviceType}
                    onClick={() => {
                      manualDown();
                    }}
                  />
                </div>
                <div className="mainInput">
                  <BtnCust
                    txt="조회"
                    type="SEARCH"
                    deviceType={deviceType}
                    onClick={() => {
                      searchClick();
                    }}
                  />
                </div>
                <div className="mainInput">
                  <BtnCust
                    txt="신규"
                    type="NONE"
                    deviceType={deviceType}
                    onClick={() => {
                      var tmpDate = date;
                      if (monFlag) {
                        if (Object.keys(grid1Select).length === 0) {
                          sendErr("선택한 행이 없습니다.");
                          return;
                        }
                        tmpDate = String(grid1Select["TIME_DATE"]).replaceAll(
                          "-",
                          "",
                        );
                      }
                      openModal({
                        array: [
                          {
                            id: "WORK_TIME_INS",
                            name: "신청서",
                            param: { date: tmpDate, userSid: 0, seq: -1 },
                          },
                        ],
                      });
                    }}
                  />
                </div>
                <div className="mainInput">
                  <BtnCust
                    txt="삭제"
                    type="DELETE"
                    deviceType={deviceType}
                    onClick={() => {
                      deleteClick();
                    }}
                  />
                </div>
              </div>
            </div>
          }>
          <TableCust2
            batch={true}
            ref={grid1Ref}
            body={grid1}
            header={grid1Header}
            height="30rem"
            width="100%"
            fixCount={3}
            onClick={async (r) => {
              setGrid1Select(r);
              return false;
            }}
            doubleClick={(v) => {
              if (v["USER_SID"] !== userSid) {
                sendErr("본인계정만 수정가능합니다.");
                return;
              }
              var tmpDate = date;
              if (monFlag) {
                tmpDate = String(v["TIME_DATE"]).replaceAll("-", "");
              }

              openModal({
                array: [
                  {
                    id: "WORK_TIME_INS",
                    name: "신청서",
                    param: {
                      date: tmpDate,
                      userSid: v["USER_SID"],
                      seq: v["SEQ"],
                    },
                  },
                ],
              });
            }}
          />
        </CommonContainer>
      </div>
    );
  },
);

export default WorkTimeMgm;
