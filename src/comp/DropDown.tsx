import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type {
  CommonDateTimePickerProps,
  CommonYearPickerProps,
  TableHandle,
  TableHeaderType,
  TableRow,
} from "../Util/Type";
import {
  IoIosArrowBack,
  IoIosArrowDown,
  IoIosArrowForward,
  IoIosArrowUp,
  IoIosCloseCircleOutline,
  IoMdArrowDropleft,
  IoMdArrowDropright,
  IoMdClose,
} from "react-icons/io";
import { TableCust, TableCust2 } from "./Table";
import { FaCheckSquare } from "react-icons/fa";
import { Calendar, CalendarTime, Divider } from "./Common";
import moment from "moment";
import { getInt, setTableChange } from "../Util/Util";
import { createPortal } from "react-dom";
import { IoCloseSharp } from "react-icons/io5";
export type ShowToken =
  | { type: "index"; value: number }
  | { type: "sep"; value: string };

export function tokenizeShowKey(showKey?: string): ShowToken[] {
  if (!showKey) return [];

  const tokens: ShowToken[] = [];
  let i = 0;

  while (i < showKey.length) {
    // 숫자 토큰
    if (/\d/.test(showKey[i])) {
      let num = "";
      while (i < showKey.length && /\d/.test(showKey[i])) {
        num += showKey[i++];
      }
      tokens.push({ type: "index", value: Number(num) });
      continue;
    }

    // 구분자(+공백 포함)
    let sep = "";
    while (i < showKey.length && !/\d/.test(showKey[i])) {
      sep += showKey[i++];
    }
    tokens.push({ type: "sep", value: sep });
  }

  return tokens;
}

// ✅ 스크롤 부모(가장 가까운 1개) 찾기: "계산 기준"용
export function getScrollParent(el: HTMLElement | null): HTMLElement | Window {
  let p: HTMLElement | null = el?.parentElement ?? null;
  while (p) {
    const s = getComputedStyle(p);
    if (/(auto|scroll|overlay)/.test(s.overflowY)) return p;
    p = p.parentElement;
  }
  return window;
}

export const CommonDropDown = React.memo(
  function CommonDropDown({
    id,
    check,
    title,
    data,
    find = false,
    header,
    dropHeight,
    onClick,
    inputKey,
    align = "NONE",
    bg,
    labelW,
    writeFlag = true,
    read = false,
  }: {
    id: string;
    check?: boolean;
    title?: string;
    data: TableRow[];
    find?: boolean;
    header: TableHeaderType[];
    dropHeight: string;
    onClick: (row: TableRow) => void;
    inputKey: { key: string; value: any; showKey: string };
    align?: "NONE" | "COL";
    bg?: string;
    labelW?: string;
    writeFlag?: boolean;
    read?: boolean;
  }) {
    const [filterData, setFilterData] = useState(data);
    const [inData, setInData] = useState("");
    const [filterTxt, setFilterTxt] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLInputElement>(null);
    const mainRef = useRef<HTMLInputElement>(null);
    const dropRef = useRef<HTMLInputElement>(null);
    const [show, setShow] = useState(false);
    const norm = (v: unknown) =>
      String(v ?? "")
        .trim()
        .toLowerCase();
    const sum = header.reduce((sum, b) => sum + parseFloat(b.w), 0) + 1;

    const [dropAlign, setDropAlign] = useState<"left" | "right">("left");
    const [dropDir, setDropDir] = useState<"top" | "bottom">("bottom");
    const baseBottomRef = useRef<number | null>(null); // "닫혀 있을 때"의 bottom 기준(px)
    const baseSpRef = useRef<Window | HTMLElement | null>(null); // 그때의 스크롤 부모
    const [pos, setPos] = useState({
      x: containerRef.current?.getBoundingClientRect().top,
      y: containerRef.current?.getBoundingClientRect().left,
    });
    const scrollParentRef = useRef<Window | HTMLElement | null>(null);
    const findRef = useRef<HTMLInputElement>(null);
    const toPx = (v: string) => {
      const s = String(v).trim();
      if (s.endsWith("px")) return parseFloat(s);
      if (s.endsWith("rem")) return parseFloat(s) * 16; // 프로젝트 rem 기준이 다르면 조정
      if (s.endsWith("vh")) return (window.innerHeight * parseFloat(s)) / 100;
      return parseFloat(s) || 0;
    };
    const calc = () => {
      const anchor = containerRef.current;
      const drop = dropRef.current;
      if (!anchor || !drop) return;

      const a = anchor.getBoundingClientRect();
      const d = drop.getBoundingClientRect();
      const GAP = 6;
      const margin = 8;

      let lr: "left" | "right" = "left";
      if (a.left + d.width > window.innerWidth - margin) lr = "right";
      let tb: "top" | "bottom" = "bottom";
      if (a.bottom + GAP + d.height > window.innerHeight - margin) tb = "top";

      setDropAlign(lr);
      setDropDir(tb);

      let left = lr === "left" ? a.left : a.right - d.width; // right align이면 dropdown width만큼 빼서 맞춤

      // ✅ top 계산 (y 축)
      let top =
        tb === "bottom"
          ? a.bottom + GAP
          : a.top - d.height - GAP * 3 - a.height;

      // 화면 밖 클램프
      left = Math.min(
        Math.max(left, margin),
        window.innerWidth - d.width - margin,
      );
      top = Math.min(
        Math.max(top, margin),
        window.innerHeight - d.height - margin,
      );

      setPos({ x: top, y: left });
    };

    useEffect(() => {
      if (find && filterTxt) {
        if (filterTxt.length > 0) {
          const target = norm(filterTxt);
          const filterTmp = data.filter((item) =>
            header.some((kv) => norm(item[kv.key]).includes(target)),
          );
          if (filterTmp.length === 0) {
            setFilterData(data);
          } else {
            setFilterData(filterTmp);
          }
        } else {
          setFilterData(data);
        }
      } else {
        setFilterData(data);
      }
    }, [data, filterTxt, find]);

    useEffect(() => {
      const tmp = data.findIndex(
        (item) => item[inputKey.key] === inputKey.value,
      );
      if (tmp !== -1) {
        var txt = "";
        const token = tokenizeShowKey(inputKey.showKey);
        token.forEach((item) => {
          if (item.type === "index") {
            txt = txt + data[tmp][header[item.value].key];
          } else {
            txt = txt + item.value;
          }
        });
        setInData(txt);
      } else {
        if (inputKey.value) {
          setInData(inputKey.value);
        } else {
          setInData("");
        }
      }
    }, [inputKey]);

    const toggle = () => {
      if (read === false) {
        setShow((prev) => {
          const next = !prev;

          // ✅ 닫혀있다가 "열릴 때"만 기준 저장
          if (!next) {
            const anchor = containerRef.current;
            const sp = getScrollParent(anchor);

            baseSpRef.current = sp;

            if (sp === window) {
              // "window bottom" 저장 (viewport 하단)
              baseBottomRef.current = window.innerHeight;
            } else {
              // 스크롤 컨테이너면 "보이는 영역 하단" 기준 저장
              baseBottomRef.current = (sp as HTMLElement).clientHeight;
            }
          }

          calc();

          return next;
        });

        if (find) {
          setFilterTxt("");

          requestAnimationFrame(() => {
            findRef.current?.focus();
          });
        }
      }
    };

    function click(value: TableRow) {
      setShow(false);
      onClick(value);
    }

    useEffect(() => {
      if (!show) return;

      const onDocPointerDown = (e: PointerEvent) => {
        const t = e.target as Node;
        if (mainRef.current?.contains(t)) return;
        if (dropRef.current?.contains(t)) return;
        setShow(false);
      };

      // 캡처 단계로 등록(중요)
      document.addEventListener("pointerdown", onDocPointerDown, true);
      return () => {
        document.removeEventListener("pointerdown", onDocPointerDown, true);
      };
    }, [show]);

    useEffect(() => {
      if (!show) return;

      const anchor = containerRef.current;
      if (!anchor) return;

      const sp = getScrollParent(anchor);
      scrollParentRef.current = sp;

      // 드롭다운 내부 스크롤은 무시하고, “외부 스크롤”만 감지하려면
      // 스크롤 이벤트 타겟이 dropRef 내부에서 발생한 경우는 무시한다.
      const onScroll = (ev: Event) => {
        const target = ev.target as Node | null;

        // drop 내부에서 난 scroll이면 무시
        if (target && dropRef.current?.contains(target)) return;

        // anchor 내부 스크롤도 상황에 따라 무시하고 싶으면 아래 조건 추가 가능:
        // if (target && containerRef.current?.contains(target as Node)) return;

        setShow(false);
      };

      const onResize = () => setShow(false);

      // scrollParent에 걸기
      if (sp === window) {
        window.addEventListener("scroll", onScroll, true);
      } else {
        (sp as HTMLElement).addEventListener("scroll", onScroll, true);
      }

      // window scroll도 같이(중첩 스크롤 케이스 대비)
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onResize);

      return () => {
        if (sp === window) {
          window.removeEventListener("scroll", onScroll, true);
        } else {
          (sp as HTMLElement).removeEventListener("scroll", onScroll, true);
        }
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onResize);
      };
    }, [show]);
    const dropWidth = header.length > 1 ? `${sum}rem` : header[0].w;
    return (
      <div
        ref={mainRef}
        className={`flex justify-center w-full rounded-md ${
          align === "NONE"
            ? "items-center gap-1 h-[100%]"
            : "flex-col gap-1 h-[3.6rem] p-[0.2rem]"
        } `}
        style={{
          backgroundColor: bg ? bg : title ? "transparent" : "transparent",
        }}>
        {title && (
          <div
            className={`flex gap-1 items-center ${
              align === "COL" ? "h-[35%] px-[1rem]" : "w-[var(--w-label)]"
            }`}
            style={{ "--w-label": labelW || "35%" } as React.CSSProperties}>
            <label
              htmlFor={id}
              className={`text-nowrap ${
                align === "COL" ? "text-gray-500" : "text-gray-800"
              }`}>
              {title}
            </label>

            {check && (
              <div className="h-full flex items-start">
                <span className={`text-red-500 text-nowrap font-bold`}>*</span>
              </div>
            )}
          </div>
        )}

        <div className="relative flex-1 h-full">
          <div
            ref={containerRef}
            className={`w-full h-full flex items-center rounded-md px-3 py-1 
               ${read ? "border-2 border-gray-400 bg-gray-100 focus:outline-none" : "border border-gray-300 bg-white focus-within:ring-1 focus-within:ring-blue-500 focus-within:border-blue-500"}`}
            onClick={toggle}>
            <input
              id={id}
              ref={inputRef}
              className="w-full h-full text-left focus:outline-none"
              readOnly={writeFlag}
              value={inData}
              onChange={(e) => {
                setInData(e.target.value);
                setShow(true);
              }}
              autoComplete="off"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault(); // form submit 방지
                  if (filterData.length === 0) {
                    if (!writeFlag) {
                      if (inputKey.key === inputKey.showKey) {
                        click({ [inputKey.key]: inData });
                      } else {
                        click({
                          [inputKey.key]: inData,
                          [inputKey.showKey]: inData,
                        });
                      }
                    }
                  } else {
                    click(filterData[0]);
                  }
                }
              }}
            />

            <div className="rounded-full iconSize cursor-pointer hover:bg-gray-200 p-[1%]">
              {show ? (
                <IoIosArrowUp className="text-gray-500" />
              ) : (
                <IoIosArrowDown className="text-gray-500" />
              )}
            </div>
          </div>
          {createPortal(
            <div
              ref={dropRef}
              style={{
                position: "fixed",
                left: pos.y,
                top: pos.x,
                width: dropWidth,
                maxHeight: toPx(dropHeight) + "3rem", // 드롭 높이 제한
              }}
              className={`z-[9999]
                border border-gray-300 rounded-md bg-white
                shadow-lg
                transition-all duration-150
                ${dropDir === "top" ? "origin-bottom" : "origin-top"}
                ${
                  show
                    ? "opacity-100 scale-y-100 pointer-events-auto"
                    : "opacity-0 scale-y-95 pointer-events-none"
                }`}>
              {find && (
                <div
                  className={`w-full mainInput h-full flex items-center bg-white rounded-md border border-gray-300 px-3 py-1
              focus-within:ring-1 focus-within:ring-blue-500 focus-within:border-blue-500`}>
                  <input
                    className="w-full h-full text-left focus:outline-none"
                    value={filterTxt}
                    onChange={(e) => {
                      setFilterTxt(e.target.value);
                    }}
                    ref={findRef}
                    placeholder="Find"
                    autoComplete="off"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault(); // form submit 방지
                        if (filterData.length === 0) {
                          if (!writeFlag) {
                            if (inputKey.key === inputKey.showKey) {
                              click({ [inputKey.key]: inData });
                            } else {
                              click({
                                [inputKey.key]: inData,
                                [inputKey.showKey]: inData,
                              });
                            }
                          }
                        } else {
                          click(filterData[0]);
                        }
                      }
                    }}
                  />
                </div>
              )}

              {header.length > 1 && (
                <TableCust
                  tableId="dropTable"
                  header={header}
                  body={filterData}
                  height={dropHeight}
                  onClick={(value) => {
                    click(value);
                  }}
                  width={sum.toString() + "rem"}
                />
              )}
              {header.length === 1 && (
                <div
                  className="flex w-full flex-col items-center overflow-y-auto overflow-x-hidden"
                  style={{ maxHeight: toPx(dropHeight) }}>
                  {filterData.map((item, index) => (
                    <span
                      key={index}
                      onClick={() => click(item)}
                      className="p-2 whitespace-pre-wrap text-[clamp(8px,0.6vw,12px)] h-[2rem] text-center text-nowrap w-full hover:bg-gray-200 cursor-pointer">
                      {item[header[0].key] ?? ` `}
                    </span>
                  ))}
                </div>
              )}
            </div>,
            document.body,
          )}
        </div>
      </div>
    );
  },
  (prev, next) => {
    return (
      prev.id === next.id &&
      prev.data === next.data &&
      prev.inputKey === next.inputKey &&
      prev.find === next.find &&
      prev.read === next.read
    );
  },
);

export function CommonMonthDatePicker({
  id,
  value,
  onClick,
  title,
  check,
  align = "NONE",
  bg,
  colSize,
  arrowNo = true,
}: {
  id: string;
  value?: string;
  onClick: (value: string) => void;
  title?: string;
  check?: boolean;
  align?: "NONE" | "COL";
  bg?: string;
  colSize?: string;
  arrowNo?: boolean;
}) {
  const [fltDate, setFltDate] = useState("");

  useEffect(() => {
    if (value === undefined) {
      setFltDate("");
    } else {
      const m = moment(value);

      if (!m.isValid()) {
        setFltDate(moment().format("YYYYMM"));
      } else {
        setFltDate(moment(value).format("YYYYMM"));
      }
    }
  }, [value]);

  return (
    <div
      className={`flex items-center w-full rounded-md ${
        align === "NONE"
          ? "items-center gap-2 h-full"
          : "flex-col gap-1 h-[3.6rem] p-[0.2rem]"
      }`}
      style={{
        backgroundColor: bg ? bg : title ? "transparent" : "transparent",
      }}>
      {title && (
        <div
          className={`flex gap-1 items-center ${
            align === "COL" ? "h-[35%] px-[1rem]" : "w-[var(--labelW)]"
          }`}
          style={
            {
              "--labelW": (colSize && colSize) || "35%",
            } as React.CSSProperties
          }>
          <label
            htmlFor={id}
            className={`text-[clamp(8px,0.6vw,12px)] text-nowrap ${
              align === "COL" ? "text-gray-500" : "text-gray-800"
            }`}>
            {title}
          </label>

          <div className="h-full flex items-start w-[0.6rem]">
            <span
              className={`text-red-500 text-nowrap text-[clamp(8px,0.6vw,12px)] font-bold ${
                check ? "" : "invisible"
              }`}>
              *
            </span>
          </div>
        </div>
      )}
      <div className="flex items-center h-full flex-1 gap-1">
        {arrowNo && (
          <div
            className="cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem] mr-[0.1rem]"
            onClick={() => {
              setFltDate((prev) => {
                const date = moment(prev).subtract(1, "month").format("YYYYMM");
                onClick(date);
                return date;
              });
            }}>
            <IoIosArrowBack className="text-gray-700 text-xl font-semibold" />
          </div>
        )}
        <Calendar
          changeDate={(value) => {
            onClick(value);
            setFltDate(value);
          }}
          date={fltDate}
          type="MONTH"
        />
        {arrowNo && (
          <div
            className="cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem] ml-[0.1rem]"
            onClick={() => {
              setFltDate((prev) => {
                const date = moment(prev).add(1, "month").format("YYYYMM");
                onClick(date);
                return date;
              });
            }}>
            <IoIosArrowForward className="text-gray-700 text-xl font-semibold" />
          </div>
        )}
      </div>
    </div>
  );
}

export function CommonDatePicker({
  id,
  value,
  onClick,
  title,
  check,
  align = "NONE",
  bg,
  colSize,
  arrowNo = true,
}: {
  id: string;
  value?: string;
  onClick: (value: string) => void;
  title?: string;
  check?: boolean;
  align?: "NONE" | "COL";
  bg?: string;
  colSize?: string;
  arrowNo?: boolean;
}) {
  const [fltDate, setFltDate] = useState("");

  useEffect(() => {
    if (value === undefined) {
      setFltDate("");
    } else {
      const m = moment(value);

      if (!m.isValid()) {
        setFltDate(moment().format("YYYYMMDD"));
      } else {
        setFltDate(moment(value).format("YYYYMMDD"));
      }
    }
  }, [value]);

  return (
    <div
      className={`flex items-center w-full rounded-md ${
        align === "NONE"
          ? "items-center gap-2 h-full"
          : "flex-col gap-1 h-[3.6rem] p-[0.2rem]"
      }`}
      style={{
        backgroundColor: bg ? bg : title ? "transparent" : "transparent",
      }}>
      {title && (
        <div
          className={`flex gap-1 items-center ${
            align === "COL" ? "h-[35%] px-[1rem]" : "w-[var(--labelW)]"
          }`}
          style={
            {
              "--labelW": (colSize && colSize) || "35%",
            } as React.CSSProperties
          }>
          <label
            htmlFor={id}
            className={`text-[clamp(8px,0.6vw,12px)] text-nowrap ${
              align === "COL" ? "text-gray-500" : "text-gray-800"
            }`}>
            {title}
          </label>

          <div className="h-full flex items-start w-[0.6rem]">
            <span
              className={`text-red-500 text-nowrap text-[clamp(8px,0.6vw,12px)] font-bold ${
                check ? "" : "invisible"
              }`}>
              *
            </span>
          </div>
        </div>
      )}
      <div className="flex items-center h-full flex-1 gap-1">
        {arrowNo && (
          <div
            className="cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem] mr-[0.1rem]"
            onClick={() => {
              setFltDate((prev) => {
                const date = moment(prev).subtract(1, "day").format("YYYYMMDD");
                onClick(date);
                return date;
              });
            }}>
            <IoIosArrowBack className="text-gray-700 text-xl font-semibold" />
          </div>
        )}
        <Calendar
          changeDate={(value) => {
            onClick(value);
            setFltDate(value);
          }}
          date={fltDate}
        />
        {arrowNo && (
          <div
            className="cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem] ml-[0.1rem]"
            onClick={() => {
              setFltDate((prev) => {
                const date = moment(prev).add(1, "day").format("YYYYMMDD");
                onClick(date);
                return date;
              });
            }}>
            <IoIosArrowForward className="text-gray-700 text-xl font-semibold" />
          </div>
        )}
      </div>
    </div>
  );
}

export const CommonMultiDrop = React.memo(function CommonMultiDrop({
  data,
  header,
  id,
  title,
  check,
  labelW,
  btnShow,
  rowKey,
  value,
  onChange,
}: {
  id: string;
  header: TableHeaderType[];
  data: TableRow[];
  btnShow: string;
  title: string;
  check?: boolean;
  labelW: string;
  /** 데이터가 재조회되어도 선택을 유지할 고유 컬럼 (선택 사항) */
  rowKey?: string;
  /** 부모가 관리하는 선택값 (원본 행 배열) */
  value: TableRow[];
  /** 사용자 선택/해제 시 다음 선택값 전달 */
  onChange: (rows: TableRow[]) => void;
}) {
  const { useState, useRef, useMemo, useEffect, useLayoutEffect } = React;

  // 1. 원본 행 식별: 고유 컬럼이 없으면 원본 인덱스 사용
  const { rows, stableKeys } = useMemo(() => {
    const keys = data.map((row) => (rowKey ? row[rowKey] : undefined));
    const stableKeys =
      Boolean(rowKey) &&
      keys.every((key) => typeof key === "string" || typeof key === "number") &&
      new Set(keys.map((key) => `${typeof key}:${key}`)).size === data.length;

    return {
      stableKeys,
      rows: data.map((row, index) => ({
        key: stableKeys
          ? `key:${typeof keys[index]}:${keys[index]}`
          : `index:${index}`,
        row,
      })),
    };
  }, [data, rowKey]);

  const rowMap = useMemo(
    () => new Map(rows.map((item) => [item.key, item])),
    [rows],
  );
  // 부모의 value만을 선택 상태의 기준으로 사용한다.
  // 고유 컬럼이 없다면 원본 행 객체의 참조로 매칭한다.
  const selectedRows = useMemo(() => {
    const referenceMap = new Map(rows.map((item) => [item.row, item]));
    const seen = new Set<string>();
    const result: typeof rows = [];
    for (const row of value) {
      const raw = rowKey ? row[rowKey] : undefined;
      const item = stableKeys
        ? rowMap.get(`key:${typeof raw}:${raw}`)
        : referenceMap.get(row);
      if (item && !seen.has(item.key)) {
        seen.add(item.key);
        result.push(item);
      }
    }
    return result;
  }, [value, rows, rowMap, rowKey, stableKeys]);

  const selectedSet = useMemo(
    () => new Set(selectedRows.map(({ key }) => key)),
    [selectedRows],
  );

  const [txt, setTxt] = useState("");
  const [show, setShow] = useState(false);
  const [show2, setShow2] = useState(false);
  const [btnNum, setBtnNum] = useState(0);
  const [position, setPosition] = useState({
    left: 0,
    top: 0,
    bottom: 0,
    width: 0,
    vw: 0,
    vh: 0,
  });
  const divRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const divRef2 = useRef<Record<string, HTMLSpanElement>>({});
  const badgeRef = useRef<HTMLSpanElement>(null);
  const arrowRef = useRef<HTMLButtonElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const focusPending = useRef(false);
  const tableHandler = useRef<TableHandle>(null);

  // 2. 검색 결과와 체크 상태는 별도 state 없이 계산
  const mainHeader = useMemo<TableHeaderType[]>(
    () => [
      { key: "CHK", value: "", w: "3rem" },
      ...header
        .filter((item) => item.key !== "CHK")
        .map((item) => ({ ...item })),
    ],
    [header],
  );

  const filteredRows = useMemo(() => {
    const keyword = txt.trim().toLowerCase();

    if (!keyword) return rows;

    const getRank = (row: TableRow) => {
      const values = Object.entries(row)
        .filter(([key]) => key !== "CHK")
        .map(([, value]) => String(value ?? "").toLowerCase());

      if (values.some((v) => v === keyword)) return 0;
      if (values.some((v) => v.startsWith(keyword))) return 1;
      if (values.some((v) => v.includes(keyword))) return 2;

      return 3;
    };

    return rows
      .filter(({ row }) => getRank(row) < 3)
      .sort((a, b) => getRank(a.row) - getRank(b.row));
  }, [rows, txt]);

  const mainBody = useMemo<TableRow[]>(
    () =>
      filteredRows.map(({ key, row }) => ({
        ...row,
        CHK: selectedSet.has(key),
      })),
    [filteredRows, selectedSet],
  );

  // 3. 선택/해제는 다음 값을 부모에게 전달한다.
  // 부모가 value를 갱신하면 버튼, 체크박스, 팝오버가 함께 갱신된다.
  const changeCheck = (key: string, checked: boolean) => {
    const item = rowMap.get(key);
    if (!item || selectedSet.has(key) === checked) return;
    const next = checked
      ? [...selectedRows, item]
      : selectedRows.filter((v) => v.key !== key);
    onChange(next.map(({ row }) => row));
  };

  const getChk = () => {
    const tmp = tableHandler.current?.getChk() ?? {};
    const next = new Map(selectedRows.map((item) => [item.key, item]));

    filteredRows.forEach((item, i) => {
      const flag = tmp[i]?.["CHK"] === true;

      if (flag && rowMap.has(item.key)) {
        next.set(item.key, item);
      } else {
        next.delete(item.key);
      }
    });

    onChange(Array.from(next.values(), ({ row }) => row));
  };
  const clearAll = () => {
    if (value.length > 0) onChange([]);
    setShow2(false);
  };

  const cancelHoverTimer = () => {
    if (hoverTimer.current !== null) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };

  const handleMouseEnter = () => {
    cancelHoverTimer();
    setShow2(true);
  };

  const handleMouseLeave = () => {
    cancelHoverTimer();
    hoverTimer.current = setTimeout(() => {
      setShow2(false);
      hoverTimer.current = null;
    }, 350);
  };

  useEffect(() => {
    if (!show) {
      focusPending.current = false;
      return;
    }

    if (!focusPending.current) return;

    const frame = requestAnimationFrame(() => {
      searchRef.current?.focus({ preventScroll: true });
      focusPending.current = false;
    });

    return () => cancelAnimationFrame(frame);
  }, [show, txt, selectedRows]);

  useEffect(
    () => () => {
      if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
    },
    [],
  );

  // 4. 실제 버튼 + gap + 더보기 배지 + 화살표 너비 측정
  useLayoutEffect(() => {
    const el = divRef.current;
    if (!el) return;

    const calculate = () => {
      const style = getComputedStyle(el);
      const available = Math.max(
        0,
        el.clientWidth -
          (parseFloat(style.paddingLeft) || 0) -
          (parseFloat(style.paddingRight) || 0),
      );
      const gap = parseFloat(style.columnGap) || 0;
      const widths = selectedRows.map(
        ({ key }) => divRef2.current[key]?.getBoundingClientRect().width ?? 0,
      );
      const arrowWidth = arrowRef.current?.getBoundingClientRect().width ?? 0;
      // +전체개수 배지를 측정해 숨김 개수 배지의 최대 자릿수 공간 확보
      const badgeWidth = badgeRef.current?.getBoundingClientRect().width ?? 0;
      const fullWidth = widths.reduce(
        (sum, width) => sum + width + gap,
        arrowWidth,
      );

      if (fullWidth <= available) {
        setBtnNum(widths.length);
        return;
      }

      let used = arrowWidth + badgeWidth + gap;
      let count = 0;
      for (const width of widths) {
        if (used + width + gap > available) break;
        used += width + gap;
        count++;
      }
      setBtnNum(count);
    };

    calculate();
    const observer = new ResizeObserver(calculate);
    observer.observe(el);
    if (measureRef.current) observer.observe(measureRef.current);
    if (arrowRef.current) observer.observe(arrowRef.current);
    return () => observer.disconnect();
  }, [selectedRows, btnShow]);

  const hiddenCount = Math.max(0, selectedRows.length - btnNum);
  const overflowOpen = show2 && hiddenCount > 0;

  useEffect(() => {
    if (hiddenCount === 0) setShow2(false);
  }, [hiddenCount]);

  // 5. Portal 위치: 스크롤, 창 크기, 입력 영역 크기 변화 감지
  useLayoutEffect(() => {
    const el = divRef.current;
    if (!el || (!show && !overflowOpen)) return;
    const updatePosition = () => {
      const rect = el.getBoundingClientRect();
      const next = {
        left: rect.left,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        vw: document.documentElement.clientWidth,
        vh: window.innerHeight,
      };
      setPosition((prev) =>
        Object.keys(next).every(
          (key) =>
            prev[key as keyof typeof next] === next[key as keyof typeof next],
        )
          ? prev
          : next,
      );
    };
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(el);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [show, overflowOpen]);

  // Portal도 내부 영역으로 취급하여 클릭할 때 닫히지 않게 처리
  useEffect(() => {
    if (!show && !overflowOpen) return;
    const close = () => {
      if (hoverTimer.current !== null) {
        clearTimeout(hoverTimer.current);
        hoverTimer.current = null;
      }
      setShow(false);
      setShow2(false);
    };
    const outside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (
        [divRef.current, dropRef.current, popRef.current].some((el) =>
          el?.contains(target),
        )
      )
        return;
      close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [show, overflowOpen]);

  const chipClass =
    "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#D5DFED] bg-[#EFF4FA] px-2 py-0.5 text-xs text-[#334155]";
  const badgeClass =
    "shrink-0 whitespace-nowrap rounded-md bg-blue-50 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-blue-600";
  const labelOf = (row: TableRow) => String(row[btnShow] ?? "");
  const renderChip = ({ key, row }: (typeof rows)[number]) => (
    <button
      key={key}
      type="button"
      title={`${labelOf(row)} 선택 해제`}
      onClick={(e) => {
        e.stopPropagation();
        changeCheck(key, false);
      }}
      className={`${chipClass} group cursor-pointer hover:bg-[#C5D3E8] transition-colors`}>
      <span>{labelOf(row)}</span>
      <span
        aria-hidden="true"
        className="leading-none text-slate-400 group-hover:text-red-500">
        ×
      </span>
    </button>
  );

  const panelWidth = (minimum: number) =>
    Math.max(0, Math.min(Math.max(position.width, minimum), position.vw - 16));
  const panelLeft = (width: number) =>
    Math.max(8, Math.min(position.left, position.vw - width - 8));
  const popWidth = panelWidth(240);
  const dropWidth = panelWidth(260);
  const popAbove =
    position.top >= 140 || position.top >= position.vh - position.bottom;
  const dropAbove =
    position.vh - position.bottom < 300 &&
    position.top > position.vh - position.bottom;
  const popHeight = Math.max(
    0,
    (popAbove ? position.top : position.vh - position.bottom) - 8,
  );
  const dropHeight = Math.max(
    0,
    (dropAbove ? position.top : position.vh - position.bottom) - 8,
  );

  return (
    <div className="flex h-full w-full min-w-0 items-center justify-center gap-1 rounded-md">
      {title && (
        <div
          className="flex shrink-0 items-center gap-1"
          style={{ width: labelW || "35%" }}>
          <label htmlFor={id} className="whitespace-nowrap text-gray-800">
            {title}
          </label>
          {check && <span className="font-bold text-red-500">*</span>}
        </div>
      )}
      <div className="relative h-full min-w-0 flex-1">
        {/* 보이지 않는 측정 영역: 실제 버튼과 크기 관련 CSS 동일 */}
        <div
          className="pointer-events-none invisible absolute h-0 w-0 overflow-hidden"
          aria-hidden="true">
          <div ref={measureRef} className="flex w-max items-center gap-2">
            {selectedRows.map(({ key, row }) => (
              <span
                key={key}
                ref={(node) => {
                  if (node) divRef2.current[key] = node;
                  else delete divRef2.current[key];
                }}
                className={chipClass}>
                <span>{labelOf(row)}</span>
                <span className="leading-none">×</span>
              </span>
            ))}
            <span ref={badgeRef} className={badgeClass}>
              +{selectedRows.length}
            </span>
          </div>
        </div>

        {/* 실제 입력 영역 */}
        <div
          ref={divRef}
          onClick={(e) => {
            e.stopPropagation();
            setShow((prev) => !prev);
          }}
          className={`flex h-full w-full min-w-0 cursor-pointer items-center gap-2 overflow-hidden rounded-md border bg-white px-1 py-1 ${show ? "border-blue-500 ring-1 ring-blue-500" : "border-gray-300"}`}>
          {selectedRows.slice(0, btnNum).map(renderChip)}
          {selectedRows.length === 0 && (
            <span className="min-w-0 flex-1 truncate px-1 text-xs text-slate-400">
              선택하세요
            </span>
          )}
          {hiddenCount > 0 && (
            <button
              type="button"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              onFocus={handleMouseEnter}
              onClick={(e) => {
                e.stopPropagation();
                handleMouseEnter();
              }}
              aria-expanded={overflowOpen}
              aria-label={`숨겨진 선택 항목 ${hiddenCount}개 보기`}
              className={`${badgeClass} cursor-pointer transition-colors ${overflowOpen ? "bg-blue-200 text-blue-700" : "hover:bg-blue-100"}`}>
              +{hiddenCount}
            </button>
          )}
          <button
            id={id}
            ref={arrowRef}
            type="button"
            aria-label={`${title || "항목"} 목록 열기`}
            aria-expanded={show}
            onClick={(e) => {
              e.stopPropagation();
              setShow((prev) => !prev);
            }}
            className="ml-auto inline-flex size-4 shrink-0 items-center justify-center text-slate-500">
            <svg
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true">
              <path
                d={show ? "M4 10L8 6L12 10" : "M4 6L8 10L12 6"}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        {/* 선택 항목 팝오버: 전체 선택 항목 표시 및 전체 해제 */}
        {overflowOpen &&
          position.vw > 0 &&
          createPortal(
            <div
              ref={popRef}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[10001] overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
              style={{
                left: panelLeft(popWidth),
                width: popWidth,
                maxHeight: popHeight,
                ...(popAbove
                  ? { bottom: position.vh - position.top + 4 }
                  : { top: position.bottom + 4 }),
              }}>
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <span className="text-xs font-medium text-slate-600">
                  선택된 항목{" "}
                  <span className="text-blue-600">{selectedRows.length}개</span>
                </span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="shrink-0 text-xs text-slate-500 hover:text-red-500">
                  전체 해제
                </button>
              </div>
              <div className="flex max-h-[120px] flex-wrap gap-1.5 overflow-auto">
                {selectedRows.map(renderChip)}
              </div>
            </div>,
            document.body,
          )}

        {/* 검색 및 체크박스 목록 */}
        {show &&
          position.vw > 0 &&
          createPortal(
            <div
              ref={dropRef}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[10000] overflow-auto rounded-lg border border-slate-300 bg-white shadow-lg"
              style={{
                left: panelLeft(dropWidth),
                width: dropWidth,
                maxHeight: dropHeight,
                ...(dropAbove
                  ? { bottom: position.vh - position.top + 2 }
                  : { top: position.bottom + 2 }),
              }}>
              <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
                <svg
                  viewBox="0 0 20 20"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="shrink-0 text-slate-400"
                  aria-hidden="true">
                  <circle cx="8.5" cy="8.5" r="5.5" />
                  <path d="M13 13l4 4" strokeLinecap="round" />
                </svg>
                <input
                  ref={searchRef}
                  autoFocus
                  value={txt}
                  onChange={(e) => setTxt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;

                    if (e.key === "Escape") {
                      e.preventDefault();
                      e.stopPropagation();

                      setShow(false);
                      setShow2(false);
                      setTxt("");

                      return;
                    }

                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();

                      const item = filteredRows[0];

                      if (item) {
                        changeCheck(item.key, true);
                        setTxt("");

                        setTimeout(() => {
                          searchRef.current?.focus({ preventScroll: true });
                        }, 100);
                      }
                    }
                  }}
                  autoComplete="off"
                  placeholder="찾기"
                  aria-label="항목 검색"
                  className="min-w-0 flex-1 text-sm outline-none"
                />
                {txt && (
                  <button
                    type="button"
                    onClick={() => setTxt("")}
                    aria-label="검색어 지우기"
                    className="text-slate-400 hover:text-red-500">
                    ×
                  </button>
                )}
              </div>
              {mainBody.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-400">
                  검색 결과가 없습니다.
                </div>
              ) : (
                <TableCust2
                  ref={tableHandler}
                  body={mainBody}
                  header={mainHeader}
                  height="15rem"
                  width="100%"
                  batch={true}
                />
              )}
              <div className="flex items-center justify-between border-t border-slate-200 px-3 py-2 text-xs">
                <span className="font-medium text-blue-600">
                  {selectedRows.length}개 선택
                </span>
                <button
                  type="button"
                  onClick={() => {
                    getChk();
                    setShow(false);
                  }}
                  className="rounded bg-blue-600 px-2 py-1 text-white hover:bg-blue-700">
                  선택 완료
                </button>
              </div>
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
});

export function CommonDateTimePicker({
  id,
  value,
  onClick,
  title,
  check,
  align = "NONE",
  bg,
  colSize,
  arrowNo = true,
  format = "YYYY-MM-DD",
  inputFormat = "YYYYMMDD",
}: CommonDateTimePickerProps) {
  const [fltDate, setFltDate] = useState("");

  useEffect(() => {
    if (!value) {
      setFltDate("");
      return;
    }

    const m = moment(value, inputFormat, true);
    setFltDate(m.isValid() ? m.format(inputFormat) : "");
  }, [value, inputFormat]);

  const formatToken = format.replace(/\[[^\]]*\]|\\./g, "");
  const isDay = formatToken.includes("D");
  const isMonth = formatToken.includes("M");
  const isDateTime = /[Hms]/.test(formatToken);
  const unit: "year" | "month" | "day" =
    !isDay && !isDateTime && formatToken.includes("Y") && !isMonth
      ? "year"
      : !isDay && !isDateTime && isMonth
        ? "month"
        : "day";

  const unitName = unit === "year" ? "년도" : unit === "month" ? "월" : "일";

  const changeDate = (next: string) => {
    setFltDate(next);
    onClick(next);
  };

  const moveDate = (direction: number) => {
    const parsed = moment(fltDate, inputFormat, true);
    const current = parsed.isValid() ? parsed : moment();
    const next = current.clone().add(direction, unit).format(inputFormat);
    changeDate(next);
  };

  return (
    <div
      className={`flex items-center w-full rounded-md ${
        align === "NONE"
          ? "items-center gap-2 h-full"
          : "flex-col gap-1 h-[3.6rem] p-[0.2rem]"
      }`}
      style={{ backgroundColor: bg ?? "transparent" }}>
      {title && (
        <div
          className={`flex gap-1 items-center ${
            align === "COL" ? "h-[35%] px-[1rem]" : "w-[var(--labelW)]"
          }`}
          style={{ "--labelW": colSize || "35%" } as CSSProperties}>
          <label
            htmlFor={id}
            className={`text-[clamp(8px,0.6vw,12px)] text-nowrap ${
              align === "COL" ? "text-gray-500" : "text-gray-800"
            }`}>
            {title}
          </label>

          <div className="h-full flex items-start w-[0.6rem]">
            <span
              className={`text-red-500 text-nowrap text-[clamp(8px,0.6vw,12px)] font-bold ${
                check ? "" : "invisible"
              }`}>
              *
            </span>
          </div>
        </div>
      )}

      <div className="flex items-center h-full min-w-0 flex-1 gap-1">
        {arrowNo && (
          <button
            type="button"
            aria-label={`이전 ${unitName}`}
            className="shrink-0 cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem] mr-[0.1rem]"
            onClick={() => moveDate(-1)}>
            <IoIosArrowBack className="text-gray-700 text-xl font-semibold" />
          </button>
        )}

        <div className="min-w-0 flex-1 h-full">
          <CalendarTime
            id={id}
            changeDate={changeDate}
            date={fltDate}
            format={format}
            inputFormat={inputFormat}
          />
        </div>

        {arrowNo && (
          <button
            type="button"
            aria-label={`다음 ${unitName}`}
            className="shrink-0 cursor-pointer rounded-full hover:bg-gray-200 p-[0.15rem] ml-[0.1rem]"
            onClick={() => moveDate(1)}>
            <IoIosArrowForward className="text-gray-700 text-xl font-semibold" />
          </button>
        )}
      </div>
    </div>
  );
}

export function CommonYearPicker(props: CommonYearPickerProps) {
  return <CommonDateTimePicker {...props} format="YYYY년" inputFormat="YYYY" />;
}
