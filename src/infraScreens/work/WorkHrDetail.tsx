import { CommonContainer } from "../../comp/Container";
import { CommonInput } from "../../comp/Input";
import type { ModalComp } from "../../Util/Type";
import { ApplyListRow, ConfirmBox, EmptyBox, PastList } from "../gear/GearUtil";

export default function WorkHrDetail({
  param,
  onClose,
  pgmId,
  headerAction,
  outParam,
}: ModalComp) {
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
          <div>
            {" "}
            <PastList deviceType="PC" pc={true} rows={[]} rowsOf={(r) => []} />
          </div>
        </div>
      </CommonContainer>
    </div>
  );
}
