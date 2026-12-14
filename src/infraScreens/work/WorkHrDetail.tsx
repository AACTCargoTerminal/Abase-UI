import { useCallback, useEffect } from "react";
import { CommonContainer } from "../../comp/Container";
import { CommonInput } from "../../comp/Input";
import { TableCust2 } from "../../comp/Table";
import type { ModalComp, TableRow } from "../../Util/Type";
import { getApi, sendErr, sendLoading } from "../../Util/Util";
import {
  ApplyDetail,
  ApplyListRow,
  ConfirmBox,
  EmptyBox,
  PastList,
} from "../gear/GearUtil";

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
  }

  useEffect(() => {
    searchClick();
  }, []);

  const searchClick = useCallback(async () => {
    sendLoading(true);
    const ret = await getApi<Record<number, TableRow[]>>({
      baseUrl: "INFRA",
      method: "GET",
      url: `/work/getWorkL010_009?date=${String(param.REQ_DATE).replaceAll("-", "")}&userSid=${param.USER_SID}`,
      pgmId: pgmId,
      sucFlag: true,
    });
    sendLoading(false);
  }, [param]);

  return (
    <div className="px-5 py-2 flex flex-col gap-2">
      <CommonContainer title="스케줄 정보">
        <div className="grid grid-cols-6 gap-3">
          <div className="mainInput">
            {" "}
            <CommonInput id="date" value="" label="날짜" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="team" value="" label="부서" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="terminal" value="" label="터미널" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="name" value="" label="이름" read={true} />
          </div>

          <div className="mainInput">
            {" "}
            <CommonInput
              id="schStatus"
              value=""
              label="스케줄 상태"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="seq" value="" label="순번" />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="monFlag"
              value=""
              label="이관처리유무"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="apprName" value="" label="확정자" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="apprDate" value="" label="확정시기" read={true} />
          </div>
          <div className="col-span-3" />
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdName"
              value=""
              label="최초생성자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdDate"
              value=""
              label="최초생성시기"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateName"
              value=""
              label="마지막수정자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateDate"
              value=""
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
            <CommonInput id="otStatus" value="" label="OT 상태" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsStart"
              value=""
              label="신청 근무"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsStart"
              value=""
              label="캡스 시작"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="캡스 종료" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="요청 시작" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="요청 종료" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="연장" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="야간" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="휴일" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="휴일연장" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="capsEnd" value="" label="사유" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="capsEnd"
              value=""
              label="휴게반영유무"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="apprName" value="" label="확정자" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput id="apprDate" value="" label="확정시기" read={true} />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdName"
              value=""
              label="최초생성자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="createdDate"
              value=""
              label="최초생성시기"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateName"
              value=""
              label="마지막수정자"
              read={true}
            />
          </div>
          <div className="mainInput">
            {" "}
            <CommonInput
              id="updateDate"
              value=""
              label="마지막수정시기"
              read={true}
            />
          </div>
        </div>
      </CommonContainer>
      <CommonContainer title="LOG">
        <TableCust2 body={[]} header={[]} height="15rem" width="100%" />
      </CommonContainer>
    </div>
  );
}
