import React, { useCallback, useEffect, useRef, useState } from "react";
import type { BtnFunType, BtnType, MenuBtnType } from "../Util/Type";
import { createPortal } from "react-dom";
import {
  LuFileSpreadsheet,
  LuPrinter,
  LuSearch,
  LuTrash2,
  LuX,
} from "react-icons/lu";

export function Btn({
  onClick,
  txt,
  width = "100%",
  type,
  tooltip,
  deviceType = "PC",
}: BtnType) {
  const lockedRef = useRef(false);
  function setColor(type: BtnFunType): string {
    switch (type) {
      case "CLOSE":
        return "#cccccc";
      case "SAVE":
        return "#336699";
      case "DELETE":
        return "#FF0000";
      case "SEARCH":
        return "#669933";
      case "PRINT":
        return "#99cc66";
      case "EXCEL":
        return "#666699";
      case "NONE":
      default:
        return "#66cc99";
    }
  }

  const handleClick = useCallback(() => {
    if (lockedRef.current) return; // 더블클릭/연타 차단
    lockedRef.current = true;

    try {
      onClick?.();
    } finally {
      // 너무 길면 UX가 답답하니 보통 300~800ms 정도
      window.setTimeout(() => {
        lockedRef.current = false;
      }, 500);
    }
  }, [onClick]);

  return (
    <div className="flex items-center justify-center cursor-pointer btnHeight">
      {deviceType === "PC" ? (
        <div
          title={tooltip}
          className={`z-5 w-fit h-[100%] flex p-[0.2rem] justify-center items-center rounded-md bg-[var(--bg)]`}
          onClick={(e) => {
            e.stopPropagation();
            handleClick();
          }}
          style={
            {
              "--bg": type && setColor(type),
            } as React.CSSProperties
          }>
          <div
            className="h-full w-full text-white border-[0.15rem] border-[#FFFFFFEE] rounded-md flex items-center justify-center bg-[var(--bg)] hover:text-gray-700 hover:bg-[var(--hov-bg)]"
            style={
              {
                "--bg": type && setColor(type),
                "--hov-bg": "#FFFFFF80",
              } as React.CSSProperties
            }>
            <span
              className="tracking-[0.1rem] px-[0.5rem] text-nowrap"
              style={{ userSelect: "none" }}>
              {txt}
            </span>
          </div>
        </div>
      ) : (
        <div
          title={tooltip}
          className={`z-5 w-fit h-[100%] flex justify-center items-center rounded-md bg-[var(--bg)] duration-100 active:scale-90`}
          onClick={(e) => {
            e.stopPropagation();
            handleClick();
          }}
          style={
            {
              "--bg": type && setColor(type),
            } as React.CSSProperties
          }>
          <span
            className="tracking-[0.1rem] px-[0.3rem] text-[8px] text-nowrap"
            style={{ userSelect: "none" }}>
            {txt}
          </span>
        </div>
      )}
    </div>
  );
}

export function MobileBtn({
  onClick,
  txt,
  width = "100%",
  type,
  tooltip,
}: BtnType) {
  const lockedRef = useRef(false);
  function setColor(type: BtnFunType): string {
    switch (type) {
      case "CLOSE":
        return "#cccccc";
      case "SAVE":
        return "#336699";
      case "DELETE":
        return "#FF0000";
      case "SEARCH":
        return "#669933";
      case "PRINT":
        return "#99cc66";
      case "EXCEL":
        return "#666699";
      case "NONE":
      default:
        return "#66cc99";
    }
  }

  const handleClick = useCallback(() => {
    if (lockedRef.current) return; // 더블클릭/연타 차단
    lockedRef.current = true;

    try {
      onClick?.();
    } finally {
      // 너무 길면 UX가 답답하니 보통 300~800ms 정도
      window.setTimeout(() => {
        lockedRef.current = false;
      }, 500);
    }
  }, [onClick]);

  return (
    <div className="flex items-center justify-center cursor-pointer btnHeight">
      <div
        title={tooltip}
        className={`z-5 w-fit h-[100%] flex p-[0.2rem] justify-center items-center rounded-md bg-[var(--bg)]`}
        onClick={handleClick}
        style={
          {
            "--bg": type && setColor(type),
          } as React.CSSProperties
        }>
        <div
          className="h-full w-full text-white border-[0.15rem] border-[#FFFFFFEE] rounded-md flex items-center justify-center bg-[var(--bg)] hover:text-gray-700 hover:bg-[var(--hov-bg)]"
          style={
            {
              "--bg": type && setColor(type),
              "--hov-bg": "#FFFFFF80",
            } as React.CSSProperties
          }>
          <span
            className="tracking-[0.1rem] px-[0.5rem]"
            style={{ userSelect: "none" }}>
            {txt}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MenuBtn({ data, onClick, txt, type }: MenuBtnType) {
  const [open, setOpen] = useState(false);
  const mainRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    const onDocPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (mainRef.current?.contains(t)) return;
      setOpen(false);
    };

    // 캡처 단계로 등록(중요)
    document.addEventListener("pointerdown", onDocPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onDocPointerDown, true);
  }, [open]);
  return (
    <div ref={mainRef} className="relative w-fit">
      <BtnCust type={type} txt={txt} onClick={() => setOpen((prev) => !prev)} />
      <div
        className={`absolute flex w-[200%] mt-[1%] flex-col bg-white border border-gray-300 rounded-md overflow-hidden z-999 transition duration-200 transform origin-top ${
          open
            ? "opacity-100 scale-y-100 pointer-events-auto"
            : "opacity-0 scale-y-50 pointer-events-none"
        }`}>
        {data.map((item) => (
          <span
            key={item.KEY}
            onClick={() => {
              setOpen(false);
              onClick?.(item.KEY);
            }}
            className="flex items-center justify-center text-nowrap h-[2rem] hover:bg-gray-200 cursor-pointer">
            {item.VALUE}
          </span>
        ))}
      </div>
    </div>
  );
}

export type BtnCustVariant = "solid" | "line";

export type BtnCustType = BtnType & {
  variant?: BtnCustVariant;
  icon?: React.ReactNode | null;
};

export function BtnCust({
  onClick,
  txt,
  width,
  type,
  tooltip,
  deviceType = "PC",
  variant,
  icon,
}: BtnCustType) {
  const lockedRef = useRef(false);
  function setColor(type: BtnFunType): string {
    switch (type) {
      case "CLOSE":
        return "#6B7684";
      case "SAVE":
        return "#1F5FBF";
      case "DELETE":
        return "#D93A3A";
      case "SEARCH":
        return "#1F5FBF";
      case "PRINT":
        return "#4E5968";
      case "EXCEL":
        return "#1D7346";
      case "NONE":
      default:
        return "#1F5FBF";
    }
  }

  // 색 채운 버튼의 hover 색
  function setHovColor(type: BtnFunType): string {
    switch (type) {
      case "CLOSE":
        return "#5E6874";
      case "SAVE":
        return "#1B54A8";
      case "DELETE":
        return "#BF3333";
      case "SEARCH":
        return "#1B54A8";
      case "PRINT":
        return "#454E5C";
      case "EXCEL":
        return "#1A653E";
      case "NONE":
      default:
        return "#1B54A8";
    }
  }

  // icon={null}이면 숨김
  function setIcon(type: BtnFunType): React.ReactNode {
    switch (type) {
      case "DELETE":
        return <LuTrash2 />;
      case "SEARCH":
        return <LuSearch />;
      case "PRINT":
        return <LuPrinter />;
      case "EXCEL":
        return <LuFileSpreadsheet />;
      case "CLOSE":
        return <LuX />;
      default:
        return null;
    }
  }

  // variant가 없으면 SAVE만 색 채움
  const solid = (variant ?? (type === "SAVE" ? "solid" : "line")) === "solid";
  const shown = icon === undefined ? type && setIcon(type) : icon;
  const colorClass = solid
    ? "text-white border-transparent bg-[var(--bg)] shadow-sm hover:bg-[var(--hov-bg)]"
    : `bg-white border-[#D1D6DB] shadow-xs hover:bg-[var(--hov-bg)] hover:border-[#B0B8C1] ${type === "DELETE" ? "text-[var(--bg)]" : "text-[#333D4B]"}`;

  const handleClick = useCallback(() => {
    if (lockedRef.current) return; // 더블클릭/연타 차단
    lockedRef.current = true;

    try {
      onClick?.();
    } finally {
      window.setTimeout(() => {
        lockedRef.current = false;
      }, 500);
    }
  }, [onClick]);

  return (
    <div className="flex items-center justify-center cursor-pointer">
      {deviceType === "PC" ? (
        <div
          title={tooltip}
          className={`h-[clamp(28px,1.7vw,36px)] px-[clamp(10px,0.7vw,14px)] flex gap-[0.3rem] justify-center items-center rounded-md border font-bold text-[clamp(11px,0.7vw,14px)] text-nowrap duration-100 active:scale-95 ${colorClass}`}
          onClick={(e) => {
            e.stopPropagation();
            handleClick();
          }}
          style={
            {
              width: width,
              "--bg": type && setColor(type),
              "--hov-bg": solid ? type && setHovColor(type) : "#F9FAFB",
            } as React.CSSProperties
          }>
          {shown && (
            <span
              className={`flex text-[1.15em] ${solid ? "" : "text-[var(--bg)]"}`}>
              {shown}
            </span>
          )}
          <span style={{ userSelect: "none" }}>{txt}</span>
        </div>
      ) : (
        <div
          title={tooltip}
          className={`h-[26px] px-[0.5rem] flex gap-[0.3rem] justify-center items-center rounded-md border font-bold text-[11px] text-nowrap duration-100 active:scale-90 ${colorClass}`}
          onClick={(e) => {
            e.stopPropagation();
            handleClick();
          }}
          style={
            {
              width: width,
              "--bg": type && setColor(type),
              "--hov-bg": solid ? type && setHovColor(type) : "#F9FAFB",
            } as React.CSSProperties
          }>
          {shown && (
            <span
              className={`flex text-[1.15em] ${solid ? "" : "text-[var(--bg)]"}`}>
              {shown}
            </span>
          )}
          <span style={{ userSelect: "none" }}>{txt}</span>
        </div>
      )}
    </div>
  );
}
