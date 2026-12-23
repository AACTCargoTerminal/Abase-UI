import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { CommonContainer } from "../../comp/Container";
import { CommonInput, TimeInput } from "../../comp/Input";
import { TableCust2 } from "../../comp/Table";
import type { ModalComp, TableHeaderType, TableRow } from "../../Util/Type";
import {
  confirmObj,
  getApi,
  getClass,
  getInt,
  sendErr,
  sendLoading,
} from "../../Util/Util";
import {
  ApplyDetail,
  ApplyListRow,
  ConfirmBox,
  EmptyBox,
  PastList,
} from "../gear/GearUtil";
import {
  CommonDatePicker,
  CommonDateTimePicker,
  CommonDropDown,
} from "../../comp/DropDown";
import { commonHeader2 } from "../../Util/Header";
import { confirmAsync } from "../../confirmService";
import dayjs from "dayjs";

const HEADER: TableHeaderType[] = [{ key: "SEQ", value: "순번", w: "3rem" }];

const GRID1_HEADER: TableHeaderType[] = [
  { key: "LOG_SEQ", value: "순번", w: "3rem" },
  { key: "REQ_FLAG_NAME", value: "상태", w: "6rem" },
  { key: "WORK_TYPE_NAME", value: "스케줄", w: "7rem" },
  { key: "TEAM_NAME", value: "부서", w: "5rem" },
  { key: "TERMINAL_NAME", value: "터미널", w: "4rem" },
  { key: "CAPS_START_TIME", value: "캡스시작", w: "5rem" },
  { key: "CAPS_END_TIME", value: "캡스종료", w: "5rem" },
  { key: "REQ_START_TIME", value: "요청시작", w: "5rem" },
  { key: "REQ_END_DATE", value: "요청종료날짜", w: "7rem" },
  { key: "REQ_END_TIME", value: "요청종료시간", w: "7rem" },
  { key: "ADD_WORK_HOUR", value: "연장", w: "3rem" },
  { key: "NIGHT_WORK_HOUR", value: "야간", w: "3rem" },
  { key: "HOLIDAY_WORK_HOUR", value: "휴일", w: "3rem" },
  { key: "HOLIDAY_ADD_HOUR", value: "휴일연장", w: "4rem" },
  { key: "REMARK", value: "사유", w: "10rem" },
  { key: "USABLE_FLAG", value: "사용유무", w: "4rem" },
  { key: "CREATED_NAME", value: "생성자", w: "4rem" },
  { key: "CREATED_TIME", value: "생성시간", w: "7rem" },
];

const TEAM_HEADER: TableHeaderType[] = [
  { key: "USER_ID", value: "ID", w: "5rem" },
  { key: "USER_NAME", value: "팀장명", w: "5rem" },
];

export default function WorkHrDetail({
  param,
  onClose,
  pgmId,
  headerAction,
  outParam,
}: ModalComp) {
  if (!param?.REQ_DATE || !param?.USER_SID) {
    sendErr("필수 파라미터가 없습니다.");
    onClose();
    return null;
  } else if (String(param?.REQ_DATE).length !== 8) {
    sendErr("필수 파라미터가 없습니다.");
    onClose();
    return null;
  }

  useEffect(() => {
    opcodSearch();
    searchClick();
  }, []);

  const [seqFlag, setSeqFlag] = useState(
    param?.["SEQ"] !== undefined ? param?.["SEQ"] : 0,
  );
  const [opcod, setOpcod] = useState<TableRow[]>([]);
  const [dt, setDt] = useState<TableRow[]>([]);
  const [changeValue, setChangeValue] = useState<Record<string, any>>({});

  const [orgGrid1, setOrgGrid1] = useState<TableRow[]>([]);
  const [grid1, setGrid1] = useState<TableRow[]>([]);

  const [teamLeader, setTeamLeader] = useState<TableRow[]>([]);

  const [otEditFlag, setOtEditFlag] = useState(false);

  useEffect(() => {
    if (dt.length > 0) {
      setChangeValue((prev) => ({
        WORK_TYPE_CODE: dt?.[seqFlag]?.["WORK_TYPE_CODE"] ?? "",
        WORK_TYPE_NAME: dt?.[seqFlag]?.["WORK_TYPE_NAME"] ?? "",
        OT_WORK_TYPE_CODE: dt?.[seqFlag]?.["OT_WORK_TYPE_CODE"] ?? "",
        OT_WORK_TYPE_NAME: dt?.[seqFlag]?.["OT_WORK_TYPE_NAME"] ?? "",
        CAPS_START_TIME:
          dt?.[seqFlag]?.["CAPS_START_TIME"] === "XXXX"
            ? ""
            : dt?.[seqFlag]?.["CAPS_START_TIME"],
        CAPS_END_TIME:
          dt?.[seqFlag]?.["CAPS_END_TIME"] === "XXXX"
            ? ""
            : dt?.[seqFlag]?.["CAPS_END_TIME"],
        REQ_START_TIME: dt?.[seqFlag]?.["REQ_START_TIME"] ?? "",
        REQ_END_TIME: dt?.[seqFlag]?.["REQ_END_TIME"] ?? "",
        REQ_END_DATE: dt?.[seqFlag]?.["REQ_END_DATE"] ?? "",
        ADD_WORK_HOUR: dt?.[seqFlag]?.["ADD_WORK_HOUR"] ?? "",
        NIGHT_WORK_HOUR: dt?.[seqFlag]?.["NIGHT_WORK_HOUR"] ?? "",
        HOLIDAY_WORK_HOUR: dt?.[seqFlag]?.["HOLIDAY_WORK_HOUR"] ?? "",
        HOLIDAY_ADD_HOUR: dt?.[seqFlag]?.["HOLIDAY_ADD_HOUR"] ?? "",
        REMARK: dt?.[seqFlag]?.["REMARK"] ?? "",
        APPROVE_ID: dt?.[seqFlag]?.["APPROVE_ID"] ?? "",
        OT_APPROVE_NAME: dt?.[seqFlag]?.["OT_APPROVE_NAME"] ?? "",
        OT_APPROVE_TIME: dt?.[seqFlag]?.["OT_APPROVE_TIME"] ?? "",
        HOLIDAY: dt?.[seqFlag]?.["HOLIDAY"] ?? "",
      }));
    }
    const tmp = orgGrid1.filter((prev) => prev?.["SEQ"] === seqFlag);
    setGrid1(tmp);
  }, [dt, seqFlag]);

  useEffect(() => {
    if (headerAction?.type) {
      if (headerAction?.type === "저장") {
        saveClick();
      }
      if (headerAction?.type === "휴무취소") {
        removeHoliday();
      }
    }
  }, [headerAction?.type]);

  useEffect(() => {
    if (dt?.[seqFlag]?.["TEAM_CODE"]) {
      getTeamLeader();
    }
  }, [dt?.[seqFlag]?.["TEAM_CODE"]]);

  useEffect(() => {
    if (
      changeValue?.["REQ_START_TIME"] ===
        (dt?.[seqFlag]?.["REQ_START_TIME"] ?? "") &&
      changeValue?.["REQ_END_TIME"] ===
        (dt?.[seqFlag]?.["REQ_END_TIME"] ?? "") &&
      changeValue?.["REQ_END_DATE"] === (dt?.[seqFlag]?.["REQ_END_DATE"] ?? "")
    ) {
      setOtEditFlag(false);
    } else {
      setOtEditFlag(true);
    }
  }, [
    changeValue?.["REQ_START_TIME"],
    changeValue?.["REQ_END_TIME"],
    changeValue?.["REQ_END_DATE"],
    dt?.[seqFlag]?.["REQ_START_TIME"],
    dt?.[seqFlag]?.["REQ_END_TIME"],
    dt?.[seqFlag]?.["REQ_END_DATE"],
  ]);

  const getTeamLeader = useCallback(async () => {
    const ret = await getApi<Record<number, TableRow[]>>({
      baseUrl: "AUTH",
      method: "GET",
      url: `/user/getUserP010_002?teamCode=${dt?.[seqFlag]?.["TEAM_CODE"]}`,
      pgmId: pgmId,
    });

    if (ret.ok) {
      const tmp = ret.data?.[0] ?? [];
      setTeamLeader(tmp);
      return;
    }

    setTeamLeader([]);
    return;
  }, [dt?.[seqFlag]?.["TEAM_CODE"]]);

  const searchClick = useCallback(async () => {
    sendLoading(true);
    const ret = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/work/getWorkL010_009?date=${String(param.REQ_DATE)}&userSid=${param.USER_SID}`,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
    if (ret.ok && ret.data) {
      const data = ret.data?.[0] || [];
      setDt(data);
      const data2 = ret.data?.[1] ?? [];
      setOrgGrid1(data2);
    }
  }, [param]);

  const opcodSearch = useCallback(async () => {
    const ret = await getClass("OPCOD", pgmId);
    setOpcod(ret);
  }, []);

  function floorTo30(hhmm: string) {
    if (!hhmm || hhmm.length < 4) return null;

    let hour = parseInt(hhmm.substring(0, 2), 10);
    let minute = parseInt(hhmm.substring(2, 4), 10);

    // 🔥 핵심 조건 (자바랑 동일)
    if (minute >= 55 || minute < 25) {
      minute = 0;
    } else {
      minute = 30;
    }

    // 24시 처리
    if (hour === 24) {
      hour = 0;
    }

    return `${String(hour).padStart(2, "0")}${String(minute).padStart(2, "0")}`;
  }

  const changeConfirm = (
    str: string,
    key: string,
    showKey: string,
    map: Map<string, any>,
  ): string => {
    if ((dt?.[seqFlag]?.[key] ?? "") !== (changeValue?.[key] ?? "")) {
      if (key === "REQ_END_DATE") {
        const tmpStartDate = dayjs(String(param.REQ_DATE).replaceAll("-", ""));
        const tmpEndDate = dayjs(String(changeValue[key]));
        map.set("ADD_DAY", tmpEndDate.diff(tmpStartDate, "day"));
      } else {
        map.set(key, changeValue?.[key]);
      }

      return (
        `${str} 수정 : ` +
        (dt?.[seqFlag]?.[showKey] ?? "") +
        " -> " +
        changeValue?.[showKey] +
        "\n"
      );
    } else {
      return "";
    }
  };

  const saveClick = useCallback(async () => {
    var confirm = "";
    const map = new Map();

    confirm += changeConfirm("휴무", "HOLIDAY", "HOLIDAY", map);

    const capsStart =
      dt?.[seqFlag]?.["CAPS_START_TIME"] === "XXXX"
        ? ""
        : (dt?.[seqFlag]?.["CAPS_START_TIME"] ?? "");
    const capsEnd =
      dt?.[seqFlag]?.["CAPS_END_TIME"] === "XXXX"
        ? ""
        : (dt?.[seqFlag]?.["CAPS_END_TIME"] ?? "");

    confirm += changeConfirm("스케줄", "WORK_TYPE_CODE", "WORK_TYPE_NAME", map);

    const tmp = changeConfirm(
      "신청 근무",
      "OT_WORK_TYPE_CODE",
      "OT_WORK_TYPE_NAME",
      map,
    );

    if (tmp) {
      if (
        (changeValue?.["REQ_START_TIME"] ?? "") === "" ||
        (changeValue?.["REQ_END_TIME"] ?? "") === ""
      ) {
        sendErr("OT 신청근무 변경시 요청시작, 종료는 필수입력입니다.");
        return;
      }
    }

    confirm += tmp;

    if (capsStart !== (changeValue?.["CAPS_START_TIME"] ?? "")) {
      confirm +=
        "캡스 시작 수정 : " +
        capsStart +
        " -> " +
        changeValue?.["CAPS_START_TIME"] +
        "\n";
      map.set("CAPS_START_TIME", changeValue?.["CAPS_START_TIME"]);
    }

    if (capsEnd !== (changeValue?.["CAPS_END_TIME"] ?? "")) {
      confirm +=
        "캡스 종료 수정 : " +
        capsEnd +
        " -> " +
        changeValue?.["CAPS_END_TIME"] +
        "\n";
      map.set("CAPS_END_TIME", changeValue?.["CAPS_END_TIME"]);
    }

    confirm += changeConfirm(
      "요청 시작",
      "REQ_START_TIME",
      "REQ_START_TIME",
      map,
    );
    confirm += changeConfirm("요청 종료", "REQ_END_TIME", "REQ_END_TIME", map);
    confirm += changeConfirm(
      "요청 종료 날짜",
      "REQ_END_DATE",
      "REQ_END_DATE",
      map,
    );
    confirm += changeConfirm("사유", "REMARK", "REMARK", map);
    confirm += changeConfirm("OT 확정자", "APPROVE_ID", "OT_APPROVE_NAME", map);
    confirm += changeConfirm(
      "OT 확정시간",
      "OT_APPROVE_TIME",
      "OT_APPROVE_TIME",
      map,
    );

    if (otEditFlag) {
      confirm +=
        "연장 : " +
        changeValue?.["ADD_WORK_HOUR"] +
        " 야간 : " +
        changeValue?.["NIGHT_WORK_HOUR"] +
        " 휴일 : " +
        changeValue?.["HOLIDAY_WORK_HOUR"] +
        " 휴일 연장 : " +
        changeValue?.["HOLIDAY_ADD_HOUR"];

      map.set("ADD_WORK_HOUR", changeValue?.["ADD_WORK_HOUR"] || 0);
      map.set("NIGHT_WORK_HOUR", changeValue?.["NIGHT_WORK_HOUR"] || 0);
      map.set("HOLIDAY_WORK_HOUR", changeValue?.["HOLIDAY_WORK_HOUR"] || 0);
      map.set("HOLIDAY_ADD_HOUR", changeValue?.["HOLIDAY_ADD_HOUR"] || 0);
    }

    if (confirm) {
      const cfr = await confirmAsync({ title: "재확인", message: confirm });
      if (!cfr) {
        return;
      }

      map.set("YEAR", dt?.[seqFlag]?.["YEAR"]);
      map.set("MON", dt?.[seqFlag]?.["MON"]);
      map.set("DAY", dt?.[seqFlag]?.["DAY"]);
      map.set("USER_SID", dt?.[seqFlag]?.["USER_SID"]);
      map.set("SEQ", dt?.[seqFlag]?.["SEQ"]);

      //마무리 진행
      sendLoading(true);
      const ret = await getApi<Record<number, TableRow[]>>({
        baseUrl: "INFRA",
        method: "POST",
        url: `/work/setWorkM010_034`,
        params: map,
        pgmId: pgmId,
        sucFlag: true,
      });
      sendLoading(false);
      if (ret.ok) {
        searchClick();
      }
    } else {
      sendErr("수정사항이 없습니다.");
    }
  }, [dt, changeValue, seqFlag]);

  const removeHoliday = useCallback(async () => {
    const map = new Map();
    map.set("year", dt?.[seqFlag]?.["YEAR"]);
    map.set("mon", dt?.[seqFlag]?.["MON"]);
    map.set("userSid", dt?.[seqFlag]?.["DAY"]);

    sendLoading(true);
    const res = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "POST",
      params: map,
      url: `/work/setWorkL010_042`,
      pgmId: pgmId,
    });
    sendLoading(false);

    if (res.ok) {
      searchClick();
    }
  }, [dt?.[seqFlag]]);

  return (
    <div className="px-5 py-2 flex flex-col gap-2">
      <CommonContainer title="휴가, 휴무 현황">
        <div className="grid grid-cols-6 gap-3">
          {" "}
          <div className="mainInput">
            {" "}
            <CommonInput
              id="date"
              value={changeValue?.["HOLIDAY"]}
              label="휴무"
              onChange={(v) =>
                setChangeValue((prev) => ({ ...prev, HOLIDAY: getInt(v) }))
              }
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="date"
              value={dt?.[seqFlag]?.["HOLIDAY_DEF_FLAG"] ?? ""}
              label="휴무 고정 유무"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="date"
              value={dt?.[seqFlag]?.["HOLIDAY_USE"] ?? ""}
              label="사용휴무"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="date"
              value={dt?.[seqFlag]?.["HOLIDAY_MINUS"] ?? ""}
              label="잔여 휴무"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="date"
              value={dt?.[seqFlag]?.["NEXT_HOLIDAY_MINUS"] ?? ""}
              label="잔여 반영"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="date"
              value={dt?.[seqFlag]?.["ANN_DAY"] ?? ""}
              label="연차"
              read={true}
            />
          </div>
        </div>
      </CommonContainer>
      <CommonContainer title="스케줄 정보">
        <div className="grid grid-cols-6 gap-3">
          <div className="mainInput">
            {" "}
            <CommonInput
              id="date"
              value={param?.REQ_DATE}
              label="날짜"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="team"
              value={dt?.[seqFlag]?.["TEAM_NAME"] ?? ""}
              label="부서"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="terminal"
              value={dt?.[seqFlag]?.["TERMINAL_NAME"] ?? ""}
              label="터미널"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="name"
              value={dt?.[seqFlag]?.["USER_NAME"] ?? ""}
              label="이름"
              read={true}
            />
          </div>

          <div className="mainInput">
            {" "}
            <CommonInput
              id="schStatus"
              value={dt?.[seqFlag]?.["DETAIL_NAME"] ?? ""}
              label="스케줄 상태"
              read={true}
            />
          </div>
          <div className="mainInput">
            {param?.["SEQ"] === undefined ? (
              <CommonDropDown
                data={dt}
                dropHeight="5rem"
                header={HEADER}
                id="drop"
                inputKey={{ key: "SEQ", showKey: "0", value: seqFlag }}
                onClick={(r) => setSeqFlag(r?.["SEQ"] ?? 0)}
                title="순번"
              />
            ) : (
              <CommonInput id="seq" value={seqFlag} label="순번" read={true} />
            )}{" "}
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="monFlag"
              value={dt?.[seqFlag]?.["MON_FLAG_NAME"] ?? ""}
              label="이관처리유무"
              read={true}
            />
          </div>
          <div className="mainInput">
            <CommonDropDown
              data={opcod}
              dropHeight="15rem"
              header={commonHeader2}
              id="opcod"
              inputKey={{
                key: "CODE_CODE",
                showKey: "0",
                value: changeValue?.["WORK_TYPE_CODE"] ?? "",
              }}
              check={true}
              find={true}
              onClick={(r) => {
                setChangeValue((prev) => ({
                  ...prev,
                  WORK_TYPE_CODE: r?.["CODE_CODE"] ?? "",
                  WORK_TYPE_NAME: r?.["CODE_NAME"] ?? "",
                }));
              }}
              title="스케줄근무"
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="apprName"
              value={dt?.[seqFlag]?.["APPROVE_NAME"] ?? ""}
              label="확정자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="apprDate"
              value={dt?.[seqFlag]?.["APPROVE_TIME"] ?? ""}
              label="확정시기"
              read={true}
            />
          </div>
          <div className="col-span-2" />
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdName"
              value={dt?.[seqFlag]?.["CREATED_NAME"] ?? ""}
              label="최초생성자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdDate"
              value={dt?.[seqFlag]?.["CREATED_TIME"] ?? ""}
              label="최초생성시기"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateName"
              value={dt?.[seqFlag]?.["UPDATED_NAME"] ?? ""}
              label="마지막수정자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateDate"
              value={dt?.[seqFlag]?.["UPDATED_TIME"] ?? ""}
              label="마지막수정시기"
              read={true}
            />
          </div>
        </div>
      </CommonContainer>
      <CommonContainer title="OT 정보">
        <div className="grid grid-cols-6 gap-3">
          <div className="mainInput">
            {" "}
            <CommonInput
              id="otStatus"
              value={dt?.[seqFlag]?.["STATUS_NAME"] ?? ""}
              label="OT 상태"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonDropDown
              data={opcod}
              dropHeight="15rem"
              header={commonHeader2}
              id="opcod"
              inputKey={{
                key: "CODE_CODE",
                showKey: "0",
                value: changeValue?.["OT_WORK_TYPE_CODE"] ?? "",
              }}
              check={true}
              find={true}
              onClick={(r) => {
                setChangeValue((prev) => ({
                  ...prev,
                  OT_WORK_TYPE_CODE: r?.["CODE_CODE"] ?? "",
                  OT_WORK_TYPE_NAME: r?.["CODE_NAME"] ?? "",
                }));
              }}
              title="신청 근무"
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsEnd"
              value={dt?.[seqFlag]?.["DEDUCT_FLAG"] ?? ""}
              label="휴게반영유무"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <TimeInput
              id="capsStart"
              value={changeValue?.["CAPS_START_TIME"] ?? ""}
              label="캡스 시작"
              onChange={(v) => {
                setChangeValue((prev) => ({ ...prev, CAPS_START_TIME: v }));
              }}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <TimeInput
              id="capsEnd"
              value={changeValue?.["CAPS_END_TIME"] ?? ""}
              label="캡스 종료"
              onChange={(v) => {
                setChangeValue((prev) => ({ ...prev, CAPS_END_TIME: v }));
              }}
              check={true}
            />
          </div>
          <div />
          <div className="mainInput">
            {" "}
            <TimeInput
              id="capsEnd"
              value={changeValue?.["REQ_START_TIME"] ?? ""}
              label="요청 시작"
              onChange={(v) => {
                const tmp = floorTo30(v);
                if (tmp) {
                  setChangeValue((prev) => ({ ...prev, REQ_START_TIME: tmp }));
                }
              }}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonDatePicker
              id="capsEnd"
              onClick={(v) => {
                setChangeValue((prev) => ({ ...prev, REQ_END_DATE: v }));
              }}
              value={changeValue?.["REQ_END_DATE"] ?? ""}
              title="요청 종료 날짜"
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <TimeInput
              id="capsEnd"
              value={changeValue?.["REQ_END_TIME"] ?? ""}
              label="요청 종료 시간"
              onChange={(v) => {
                const tmp = floorTo30(v);
                if (tmp) {
                  setChangeValue((prev) => ({ ...prev, REQ_END_TIME: tmp }));
                }
              }}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsEnd"
              value={changeValue?.["ADD_WORK_HOUR"] ?? 0}
              label="연장"
              onChange={(v) => {
                const tmp = confirmObj({ type: "DOUBLE", fix: 1, obj: v });
                const tmp2 = Math.ceil(Number(tmp) * 2) / 2.0;
                setChangeValue((prev) => ({
                  ...prev,
                  ADD_WORK_HOUR: tmp2,
                }));
              }}
              read={!otEditFlag}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsEnd"
              value={changeValue?.["NIGHT_WORK_HOUR"] ?? 0}
              label="야간"
              onChange={(v) => {
                const tmp = confirmObj({ type: "DOUBLE", fix: 1, obj: v });
                const tmp2 = Math.ceil(Number(tmp) * 2) / 2.0;
                setChangeValue((prev) => ({
                  ...prev,
                  NIGHT_WORK_HOUR: tmp2,
                }));
              }}
              read={!otEditFlag}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsEnd"
              value={changeValue?.["HOLIDAY_WORK_HOUR"] ?? 0}
              label="휴일"
              onChange={(v) => {
                const tmp = confirmObj({ type: "DOUBLE", fix: 1, obj: v });
                const tmp2 = Math.ceil(Number(tmp) * 2) / 2.0;
                setChangeValue((prev) => ({
                  ...prev,
                  HOLIDAY_WORK_HOUR: tmp2,
                }));
              }}
              read={!otEditFlag}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsEnd"
              value={changeValue?.["HOLIDAY_ADD_HOUR"] ?? 0}
              label="휴일연장"
              onChange={(v) => {
                const tmp = confirmObj({ type: "DOUBLE", fix: 1, obj: v });
                const tmp2 = Math.ceil(Number(tmp) * 2) / 2.0;
                setChangeValue((prev) => ({
                  ...prev,
                  HOLIDAY_ADD_HOUR: tmp2,
                }));
              }}
              read={!otEditFlag}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsEnd"
              value={changeValue?.["REMARK"] ?? ""}
              label="사유"
              onChange={(v) =>
                setChangeValue((prev) => ({
                  ...prev,
                  REMARK: v,
                }))
              }
              check={true}
              read={!changeValue?.["REQ_START_TIME"]}
            />
          </div>

          <div className="mainInput">
            {" "}
            <CommonDropDown
              data={teamLeader}
              header={TEAM_HEADER}
              dropHeight="15rem"
              id="team"
              inputKey={{
                key: "USER_ID",
                showKey: "1",
                value: changeValue?.["APPROVE_ID"] ?? "",
              }}
              onClick={(r) => {
                setChangeValue((prev) => ({
                  ...prev,
                  APPROVE_ID: r?.["USER_ID"] ?? "",
                  OT_APPROVE_NAME: r?.["USER_NAME"] ?? "",
                }));
              }}
              title="확정자"
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonDateTimePicker
              id="apprDate"
              value={changeValue?.["OT_APPROVE_TIME"] ?? ""}
              format="YYYY-MM-DD HH:mm"
              inputFormat="YYYYMMDDHHmm"
              title="확정시기"
              onClick={(v) => {
                setChangeValue((prev) => ({ ...prev, OT_APPROVE_TIME: v }));
              }}
              arrowNo={false}
              check={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdName"
              value={dt?.[seqFlag]?.["OT_CREATED_NAME"] ?? ""}
              label="최초생성자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdDate"
              value={dt?.[seqFlag]?.["OT_CREATED_TIME"] ?? ""}
              label="최초생성시기"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateName"
              value={dt?.[seqFlag]?.["OT_UPDATED_NAME"] ?? ""}
              label="마지막수정자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateDate"
              value={dt?.[seqFlag]?.["OT_UPDATED_TIME"] ?? ""}
              label="마지막수정시기"
              read={true}
            />
          </div>
        </div>
      </CommonContainer>
      <CommonContainer title="LOG">
        <TableCust2
          body={grid1}
          header={GRID1_HEADER}
          height="20rem"
          width="100%"
        />
      </CommonContainer>
    </div>
  );
}
