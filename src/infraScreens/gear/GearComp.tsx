import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import { WEEK } from "./GearUtil";
import dayjs from "dayjs";

/* ===== 신청서 · 지급 처리 · 방문 예약 · 입고 모달 ===== */

//섹션 박스
export function GearSection({
  title,
  gray = false,
  right,
  children,
}: {
  title: string;
  gray?: boolean;
  right?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className={`border border-gray-200 rounded-md p-4 ${gray ? "bg-[#fafbfc]" : "bg-white"}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="font-bold text-gray-700">{title}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

//읽기 전용 한 칸 (라벨 + 값)
export function GearInfo({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 min-h-[2rem]">
      <span className="w-[6.5rem] shrink-0 text-nowrap font-bold text-gray-800">{label}</span>
      <span className="min-w-0 truncate text-gray-700">{value || "-"}</span>
    </div>
  );
}

export function GearDatePicker({
  id,
  title,
  check,
  labelW = "6.5rem",
  arrowNo = true,
  minDate,
  maxDate,
  value,
  onChange,
}: {
  id: string;
  title: string;
  check?: boolean;
  labelW?: string;
  arrowNo?: boolean;
  minDate?: string; //YYYYMMDD 이전 막기
  maxDate?: string; //YYYYMMDD 이후 막기
  value: string; //YYYYMMDD
  onChange: (v: string) => void;
}) {
  const [show, setShow] = useState(false);
  const [month, setMonth] = useState(() => dayjs(value || undefined).startOf("month"));
  const boxRef = useRef<HTMLDivElement>(null);

  //달력 칸 (앞뒤 달 날짜는 빈칸)
  const days = useMemo(() => {
    const out: (dayjs.Dayjs | null)[] = Array(month.day()).fill(null);
    for (let d = 1; d <= month.daysInMonth(); d++) out.push(month.date(d));
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [month]);

  useEffect(() => {
    if (!show) return;
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setShow(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [show]);

  function move(n: number) {
    const v = dayjs(value || undefined)
      .add(n, "day")
      .format("YYYYMMDD");
    if (minDate && v < minDate) return;
    if (maxDate && v > maxDate) return;
    onChange(v);
    setMonth(dayjs(v).startOf("month"));
  }

  const today = dayjs().format("YYYYMMDD");

  return (
    <div className="flex w-full items-center gap-2 h-full">
      <div className="flex gap-1 items-center" style={{ width: labelW }}>
        <label htmlFor={id} className="text-[clamp(8px,0.6vw,12px)] text-nowrap text-gray-800">
          {title}
        </label>
        {check && <span className="text-red-500 text-nowrap text-[clamp(8px,0.6vw,12px)] font-bold">*</span>}
      </div>
      <div className="flex items-center h-full flex-1 min-w-0 gap-1">
        {arrowNo && (
          <div className="cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem]" onClick={() => move(-1)}>
            <IoIosArrowBack className="text-gray-700 text-xl font-semibold" />
          </div>
        )}
        <div ref={boxRef} className="relative flex-1 min-w-0 h-full">
          <input
            id={id}
            readOnly
            className="w-full h-full text-center bg-white rounded-md border border-gray-300 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={value ? dayjs(value).format("YYYY - MM - DD") : ""}
            onClick={() => {
              setMonth(dayjs(value || undefined).startOf("month"));
              setShow((prev) => !prev);
            }}
          />
          {show && (
            <div className="absolute left-0 top-full z-[9999] mt-1 w-full overflow-hidden rounded-md border border-[#ECECEC] bg-white shadow-md">
              <div className="flex h-[35px] items-center justify-between bg-[#1F1F2B] px-1">
                <div
                  className="cursor-pointer rounded-full hover:bg-[#FFFFFF20] p-1"
                  onClick={() => setMonth((m) => m.subtract(1, "month"))}
                >
                  <IoIosArrowBack className="text-white iconSize" />
                </div>
                <span className="text-white contTitle font-semibold">{month.format("YYYY년 MM월")}</span>
                <div
                  className="cursor-pointer rounded-full hover:bg-[#FFFFFF20] p-1"
                  onClick={() => setMonth((m) => m.add(1, "month"))}
                >
                  <IoIosArrowForward className="text-white iconSize" />
                </div>
              </div>
              <div className="grid grid-cols-7 p-1 text-center text-[clamp(8px,0.6vw,12px)]">
                {WEEK.map((w, i) => (
                  <div
                    key={w}
                    className={`py-1 font-semibold ${i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-gray-500"}`}
                  >
                    {w}
                  </div>
                ))}
                {days.map((d, i) => {
                  if (!d) return <div key={i} />;
                  const v = d.format("YYYYMMDD");
                  if ((minDate && v < minDate) || (maxDate && v > maxDate)) {
                    return (
                      <div key={i} className="cursor-not-allowed py-1 text-gray-300">
                        {d.date()}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={i}
                      onClick={() => {
                        onChange(v);
                        setShow(false);
                      }}
                      className={`cursor-pointer rounded-md py-1 hover:bg-gray-200 ${
                        v === value
                          ? "bg-[#1F1F2B] text-white hover:bg-[#1F1F2B]"
                          : v === today
                            ? "font-bold text-blue-600"
                            : ""
                      } ${v !== value && d.day() === 0 ? "text-red-500" : v !== value && d.day() === 6 ? "text-blue-500" : ""}`}
                    >
                      {d.date()}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        {arrowNo && (
          <div className="cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem]" onClick={() => move(1)}>
            <IoIosArrowForward className="text-gray-700 text-xl font-semibold" />
          </div>
        )}
      </div>
    </div>
  );
}

//동의서 양식 (GEAR_AGREE_FORM) : 사이즈표 칸 · 반납 기준
const AGREE_ITEMS: [string, string][] = [
  ["SPRING_FALL_JACKET", "춘추 자켓"],
  ["SPRING_FALL_TOP", "춘추 상의"],
  ["SPRING_FALL_BOTTOM", "춘추 하의"],
  ["SUMMER_TOP", "하복 상의"],
  ["SUMMER_BOTTOM", "하복 하의"],
  ["WINTER_JUMPER", "동복 점퍼"],
  ["WINTER_BOTTOM", "동복 하의"],
  ["SAFETY_SHOES", "안전화"],
  ["WINTER_SHOES", "방한화"],
];
const AGREE_RETURN = [
  ["작업복(사무복)", "지급 후 6개월 미만자", "피복대금의 30% 공제"],
  ["특수복\n(우비, 안전조끼 등)", "지급 후 9개월 미만자", "세탁 후 회수"],
  ["안전화", "지급 후 미반납 퇴사", "피복대금의 50% 공제"],
];

//동의서 본문 (화면용) : sizeOf = 품목코드 → 신청 사이즈 (없으면 "", 사이즈 없는 품목 ○)
export function GearAgreeDoc({
  user,
  sizeOf,
  date,
}: {
  user?: { userDepartName?: string; userName?: string; signData?: string; signType?: string } | null;
  sizeOf: (code: string) => string;
  date?: string; //YYYY.MM.DD, 없으면 오늘
}) {
  const th = "border border-slate-200 bg-slate-50 px-2 py-2 text-center font-semibold text-slate-600";
  const td = "border border-slate-200 px-2 py-2 text-center text-slate-700";
  const head = (n: string, s: string) => (
    <div className="mb-2.5 flex items-baseline gap-2">
      <span className="font-bold text-slate-900">{n}</span>
      <span className="text-[0.85em] text-slate-400">{s}</span>
    </div>
  );
  return (
    <div className="max-h-[62vh] overflow-y-auto rounded-lg border border-slate-200 bg-white text-[0.95em] leading-relaxed text-slate-700">
      <div className="flex items-end justify-between border-b-2 border-slate-900 px-7 pb-3 pt-6">
        <div className="flex flex-col">
          <span className="text-[1.45em] font-bold tracking-tight text-slate-900">피복 지급 동의서</span>
        </div>
        <span className="text-[0.85em] text-slate-400">{date || dayjs().format("YYYY.MM.DD")}</span>
      </div>

      <div className="flex flex-col gap-6 px-7 py-6">
        <div>
          {head("유니폼 사이즈", "신청 사이즈")}
          <table className="w-full table-fixed border-collapse text-[0.88em]">
            <tbody>
              <tr>
                {AGREE_ITEMS.map(([c, n]) => (
                  <td key={c} className={th}>
                    {n}
                  </td>
                ))}
              </tr>
              <tr>
                {AGREE_ITEMS.map(([c]) => (
                  <td key={c} className={`${td} h-[2.4rem] font-bold text-blue-600`}>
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
            피복을 지급 받은 자가 착용 만료기간 이전에 퇴사 및 전직 등으로 계속 착용할 필요가 없어진 경우에는 다음
            사항이 정하는 바에 따른다.
          </p>
          <table className="w-full table-fixed border-collapse text-[0.88em]">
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
                  <td className={`${td} whitespace-pre-line font-medium text-slate-800`}>{n}</td>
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
          <div className="mb-1 mt-4 font-semibold text-slate-900">2. 반납 관리</div>
          <p>
            반납 받은 피복류 중 재사용 가능한 것은 추가 보충 지급 시 활용하고 상태가 극히 불량하여 재활용의 가치가
            없다고 판정되는 피복은 미반납으로 간주 전항에 의거 처리한다.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
          <div className="mb-3 text-center font-semibold text-slate-900">위 내용을 확인하였으며 이에 동의합니다.</div>
          <div className="grid grid-cols-[auto_1fr_auto_1fr_auto_auto] items-center gap-x-3 text-[0.9em]">
            <span className="text-slate-400">소속</span>
            <span className="font-semibold text-slate-800">{user?.userDepartName}</span>
            <span className="text-slate-400">성명</span>
            <span className="font-semibold text-slate-800">{user?.userName}</span>
            <span className="text-slate-400">서명</span>
            <span className="flex h-[2.8rem] w-[7rem] items-center justify-center rounded-md border border-slate-200 bg-white">
              {user?.signData ? (
                <img
                  alt="서명"
                  className="h-full max-w-full object-contain p-1"
                  src={`data:${user.signType || "image/png"};base64,${user.signData}`}
                />
              ) : (
                <span className="text-[0.85em] text-slate-400">등록된 서명</span>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===== 확인 창 ===== */

//피복 확인 창
export function GearConfirm({
  open,
  title,
  desc,
  okText = "확인",
  danger,
  wide,
  maxW,
  onOk,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  desc?: React.ReactNode;
  okText?: string;
  danger?: boolean; //확인 버튼 빨강
  wide?: boolean; //넓은 창
  maxW?: string; //창 최대 폭 직접 (동의서 등)
  onOk: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [open, onCancel]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-900/40 p-4"
      onPointerDown={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        onPointerDown={(e) => e.stopPropagation()}
        style={maxW ? { maxWidth: maxW } : undefined}
        className={`w-full ${wide ? "max-w-[34rem]" : "max-w-[22rem]"} overflow-hidden rounded-xl bg-white text-[clamp(10px,0.7vw,14px)] shadow-2xl animate-[fadeIn_.2s_ease]`}
      >
        <div className="flex flex-col gap-1 px-5 pb-3 pt-5">
          <span className="text-[1.15em] font-bold text-slate-900">{title}</span>
          {desc && <span className="text-slate-500">{desc}</span>}
        </div>
        {children && <div className="px-5 pb-4">{children}</div>}
        <div className="grid grid-cols-2 gap-2 px-5 pb-5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg bg-slate-100 py-2 font-semibold text-slate-600 transition hover:bg-slate-200"
          >
            취소
          </button>
          <button
            type="button"
            onClick={onOk}
            className={`rounded-lg py-2 font-semibold text-white transition ${
              danger ? "bg-rose-500 hover:bg-rose-600" : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {okText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
