import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "../../slices/store";
import { ModalCust, ModalCust2 } from "../../comp/Common";
import { pushModalFlag } from "../../slices/user";
import {
  MODAL_BTN_MAP,
  MODAL_ROUTE_MAP,
  MODAL_SIZE_MAP,
  type ModalRouteKey,
} from "../../route";
import type { BtnType, DeviceType, TableRow } from "../../Util/Type";
import { useEffect, useRef, useState } from "react";
import { Btn, BtnCust } from "../../comp/Btn";

function isRouteKey(k: string): k is ModalRouteKey {
  return k in MODAL_ROUTE_MAP;
}

function isBtnKey(k: string): k is ModalRouteKey {
  return k in MODAL_BTN_MAP;
}
export default function Modal({
  outParam,
  deviceType,
}: {
  outParam?: (r: TableRow) => void;
  deviceType: DeviceType;
}) {
  const dispatch = useDispatch();
  const modal = useSelector((state: RootState) => state.user.modalRoute);
  const [selectNod, setSelectNod] = useState(0);
  const sendRef = useRef<TableRow | null>(null);
  const closeRef = useRef<TableRow | null>(null);
  const [headerAction, setHeaderAction] = useState<{ type: string } | null>(
    null,
  );

  const btnArray = modal.modalRoute?.reduce<Record<number, BtnType[]>>(
    (acc, rt, i) => {
      acc[i] = isBtnKey(rt.PROGRAM_ID) ? MODAL_BTN_MAP[rt.PROGRAM_ID] : [];
      return acc;
    },
    {},
  );

  useEffect(() => {
    if (!modal.flag) {
      sendRef.current = null;
    }
  }, [modal.flag]);

  // ModalCust2 버튼 신호 초기화
  useEffect(() => {
    if (headerAction == null) return;
    const id = setTimeout(() => setHeaderAction(null), 0);
    return () => clearTimeout(id);
  }, [headerAction]);

  const closeClick = () => {
    dispatch(pushModalFlag(false));
    setSelectNod(0);
    if (closeRef.current) {
      outParam?.(closeRef.current);
      closeRef.current = null;
    }
  };

  // MODAL_SIZE_MAP에 cust2로 적힌 한 장짜리 모달은 ModalCust2로 띄움
  const one = modal.modalRoute?.length === 1 ? modal.modalRoute[0] : null;
  const oneKey = one && isRouteKey(one.PROGRAM_ID) ? one.PROGRAM_ID : null;
  const oneSize = oneKey ? MODAL_SIZE_MAP[oneKey] : undefined;
  const cust2Size = typeof oneSize === "object" ? oneSize.cust2 : undefined;

  if (one && oneKey && cust2Size) {
    const Comp = MODAL_ROUTE_MAP[oneKey];
    return (
      <ModalCust2
        open={modal.flag}
        title={one.PROGRAM_NAME || ""}
        size={cust2Size}
        deviceType={deviceType}
        onClose={closeClick}
        footer={
          <>
            <BtnCust
              txt="닫기"
              type="CLOSE"
              icon={null}
              deviceType={deviceType}
              onClick={closeClick}
            />
            {MODAL_BTN_MAP[oneKey].map((item) => (
              <BtnCust
                key={item.txt}
                txt={item.txt}
                type={item.type}
                deviceType={deviceType}
                onClick={() => setHeaderAction({ type: item.txt })}
              />
            ))}
          </>
        }>
        <Comp
          onClose={() => dispatch(pushModalFlag(false))}
          param={one.param || {}}
          pgmId={one.PROGRAM_ID}
          headerAction={headerAction}
          outParam={(r) => outParam?.(r)}
          closeParam={(r) => {
            closeRef.current = r;
          }}
        />
      </ModalCust2>
    );
  }

  const nodKey = modal.modalRoute?.[selectNod]?.PROGRAM_ID;
  const nodSize = nodKey && isRouteKey(nodKey) ? MODAL_SIZE_MAP[nodKey] : "lg";

  return (
    <ModalCust
      open={modal.flag}
      onClose={closeClick}
      deviceType={deviceType}
      title={
        modal.modalRoute?.find((_, i) => i === selectNod)?.PROGRAM_NAME || ""
      }
      size={typeof nodSize === "object" ? nodSize.cust2 : nodSize}
      childrenTitle={
        btnArray?.[selectNod] !== undefined
          ? {
              [selectNod]: btnArray?.[selectNod].map((item) => (
                <BtnCust
                  onClick={() => {
                    item.onClick?.();
                    if (
                      item.actionType === "ALL" ||
                      item.actionType === "PAGE"
                    ) {
                      outParam?.({
                        [item.txt]:
                          modal.modalRoute?.[selectNod].PROGRAM_ID || "",
                      });
                    }
                  }}
                  txt={item.txt}
                  type={item.type}
                  actionType={item.actionType}
                  deviceType={deviceType}
                />
              )),
            }
          : undefined
      }
      selectNod={selectNod}
      setSelectNod={(v) => setSelectNod(v)}>
      {modal.modalRoute?.map((item, i) => {
        const Comp = isRouteKey(item.PROGRAM_ID)
          ? MODAL_ROUTE_MAP[item.PROGRAM_ID]
          : null;
        if (!Comp) {
          return null;
        }
        var params = item.param;
        if (sendRef.current !== null) {
          params = { ...item.param, ...sendRef.current };
        }
        return (
          <Comp
            onClose={() => {
              dispatch(pushModalFlag(false));
              setSelectNod(0);
            }}
            param={params || {}}
            pgmId={item.PROGRAM_ID}
            sendParam={(r) => {
              sendRef.current = r;
              setSelectNod(i + 1);
            }}
            outParam={(r) => {
              outParam?.(r);
            }}
            closeParam={(r) => {
              closeRef.current = r;
            }}
          />
        );
      })}
    </ModalCust>
  );
}
