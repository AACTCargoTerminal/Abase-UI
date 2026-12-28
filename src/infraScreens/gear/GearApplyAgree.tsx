import { useSelector } from "react-redux";
import type { RootState } from "../../slices/store";
import type { DeviceType, ModalComp, TableRow } from "../../Util/Type";
import { ModalCust2 } from "../../comp/Common";
import { BtnCust } from "../../comp/Btn";
import dayjs from "dayjs";
import { MODAL_BODY, C } from "./GearUtil";

const AGREE_ITEMS = [
  "F01",
  "F02",
  "F03",
  "U01",
  "U02",
  "W01",
  "W03",
  "A01",
  "W04",
];
const AGREE_SAME_COL: Record<string, string[]> = { W01: ["W02"] };
const AGREE_RETURN = [
  ["작업복(사무복)", "지급 후 6개월 미만자", "피복대금의 30% 공제"],
  ["특수복\n(우비, 안전조끼 등)", "지급 후 9개월 미만자", "세탁 후 회수"],
  ["안전화", "지급 후 미반납 퇴사", "피복대금의 50% 공제"],
];

/* ===== 동의서 ===== */

export default function GearApplyAgree({ param }: ModalComp) {
  return (
    <AgreeBody data={param["DATA"]} itemSizes={param["ITEM_SIZES"] || []} />
  );
}

export type GearAgreeData = {
  LABEL: string;
  DATE?: string;
  SIZES: Record<string, string>;
};

export function GearAgreeModal({
  data,
  deviceType,
  onClose,
  onAgree,
  itemSizes,
}: {
  data: GearAgreeData | null;
  deviceType: DeviceType;
  onClose: () => void;
  onAgree?: () => void;
  itemSizes: TableRow[];
}) {
  return (
    <ModalCust2
      open={!!data}
      title="피복 지급 동의서"
      size="lg"
      deviceType={deviceType}
      onClose={onClose}
      footer={
        <>
          <BtnCust
            txt="닫기"
            type="CLOSE"
            icon={null}
            deviceType={deviceType}
            onClick={onClose}
          />
          {onAgree && (
            <BtnCust
              txt="동의하고 신청"
              type="SAVE"
              deviceType={deviceType}
              onClick={onAgree}
            />
          )}
        </>
      }>
      {data && <AgreeBody data={data} itemSizes={itemSizes} />}
    </ModalCust2>
  );
}

function AgreeBody({
  data,
  itemSizes,
}: {
  data: GearAgreeData;
  itemSizes: TableRow[];
}) {
  const user = useSelector((state: RootState) => state.user.userInfo);
  return (
    <div className={MODAL_BODY}>
      <span className={C.sub}>{data.LABEL}</span>
      <GearAgreeDoc
        user={user}
        date={data.DATE}
        nameOf={(code) =>
          itemSizes.find((r) => r["ITEM_CODE"] === code)?.["ITEM_NAME"] || code
        }
        sizeOf={(code) =>
          [code, ...(AGREE_SAME_COL[code] || [])]
            .map((c) => data.SIZES[c])
            .find(Boolean) || ""
        }
      />
    </div>
  );
}

function GearAgreeDoc({
  user,
  nameOf,
  sizeOf,
  date,
}: {
  user?: {
    userDepartName?: string;
    userName?: string;
    signData?: string;
    signType?: string;
  } | null;
  nameOf: (code: string) => string;
  sizeOf: (code: string) => string;
  date?: string;
}) {
  const th =
    "border border-slate-200 bg-slate-50 px-2 py-2 text-center font-semibold text-slate-600";
  const td = "border border-slate-200 px-2 py-2 text-center text-slate-700";
  const head = (n: string, s: string) => (
    <div className="mb-2.5 flex items-baseline gap-2">
      <span className="font-bold text-slate-900">{n}</span>
      <span className="text-[0.85em] text-slate-400">{s}</span>
    </div>
  );
  return (
    <div className="max-h-[62vh] overflow-y-auto rounded-lg border border-slate-200 bg-white text-[1.1em] leading-relaxed text-slate-700">
      <div className="flex flex-col gap-6 px-7 py-6">
        <div>
          {head("유니폼 사이즈", "신청 사이즈")}
          <table className="w-full table-fixed border-collapse text-[0.95em]">
            <tbody>
              <tr>
                {AGREE_ITEMS.map((c) => (
                  <td key={c} className={th}>
                    {nameOf(c)}
                  </td>
                ))}
              </tr>
              <tr>
                {AGREE_ITEMS.map((c) => (
                  <td
                    key={c}
                    className={`${td} h-[2.4rem] font-semibold text-slate-900`}>
                    {sizeOf(c)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          {head("유니폼 관련 규정", "")}
          <div className="mb-1 font-semibold text-slate-900">1. 반납 처리</div>
          <p className="mb-2.5">
            피복을 지급 받은 자가 착용 만료기간 이전에 퇴사 및 전직 등으로 계속
            착용할 필요가 없어진 경우에는 다음 사항이 정하는 바에 따른다.
          </p>
          <table className="w-full table-fixed border-collapse text-[0.95em]">
            <tbody>
              <tr>
                <td rowSpan={2} className={th}>
                  피복명
                </td>
                <td rowSpan={2} className={th}>
                  대상
                </td>
                <td colSpan={2} className={th}>
                  반납 기준
                </td>
              </tr>
              <tr>
                <td className={th}>반납 대상</td>
                <td className={th}>공제 방법</td>
              </tr>
              {AGREE_RETURN.map(([n, a, b], i) => (
                <tr key={n}>
                  <td
                    className={`${td} whitespace-pre-line font-medium text-slate-800`}>
                    {n}
                  </td>
                  {i === 0 && (
                    <td rowSpan={AGREE_RETURN.length} className={td}>
                      임원 및 전 직원
                    </td>
                  )}
                  <td className={td}>{a}</td>
                  <td className={`${td} font-semibold text-slate-900`}>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mb-1 mt-4 font-semibold text-slate-900">
            2. 반납 관리
          </div>
          <p>
            반납 받은 피복류 중 재사용 가능한 것은 추가 보충 지급 시 활용하고
            상태가 극히 불량하여 재활용의 가치가 없다고 판정되는 피복은
            미반납으로 간주 전항에 의거 처리한다.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
          <div className="mb-1 text-center font-semibold text-slate-900">
            위 내용을 확인하였으며 이에 동의합니다.
          </div>
          <div className="mb-3 text-center tabular-nums text-slate-500">
            {date || dayjs().format("YYYY.MM.DD")}
          </div>
          <div className="grid grid-cols-[auto_1fr_auto_1fr_auto_auto] items-center gap-x-3 text-[1em]">
            <span className="text-slate-400">소속</span>
            <span className="font-semibold text-slate-800">
              {user?.userDepartName}
            </span>
            <span className="text-slate-400">성명</span>
            <span className="font-semibold text-slate-800">
              {user?.userName}
            </span>
            <span className="text-slate-400">서명</span>
            <span className="flex h-[2.8rem] w-[7rem] items-center justify-center rounded-md border border-slate-200 bg-white">
              {user?.signData ? (
                <img
                  alt="서명"
                  className="h-full max-w-full object-contain p-1"
                  src={`data:${user.signType || "image/png"};base64,${user.signData}`}
                />
              ) : (
                <span className="text-[0.85em] text-slate-400">서명 없음</span>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
