/**
 * 시간 축 화면(흐름도·일정표)의 이동 — Ctrl+휠 확대·축소, 배경 끌어 밀기.
 *
 * 흐름도에만 있던 것을 일정표도 쓰게 뺐다(2026-11-28). 계산은 `scale.wheelZoom`·`anchorScroll`·`viewCenter`
 * (순수, 테스트)가 하고 여기는 DOM 에 붙이기만 한다.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { anchorScroll, viewCenter, wheelZoom } from "./scale";

/**
 * Ctrl+휠(트랙패드 핀치도 ctrlKey 로 온다)로 배율을 바꾼다. 포인터 아래 날짜가 제자리에 머문다.
 * 단추(월·주·일)처럼 바깥에서 배율이 바뀌면 **보이는 부분의 가운데**를 제자리에 둔다.
 *
 * `offset` 은 스크롤 상자 안에서 그림이 시작되기 전의 폭(흐름도 단계 거터, 일정표 이름 칸).
 */
export function useWheelZoom(
  scrollRef: React.RefObject<HTMLElement | null>,
  pxPerDay: number,
  onZoom: ((pxPerDay: number) => void) | undefined,
  offset: number,
) {
  /** 휠 확대 뒤 맞출 스크롤 — 다시 그린 다음에 적용해야 새 폭이 있다. */
  const pendingScroll = useRef<number | null>(null);
  const latest = useRef({ pxPerDay, onZoom, offset });
  latest.current = { pxPerDay, onZoom, offset };
  const shown = useRef(pxPerDay);

  // React 의 onWheel 은 passive 라 브라우저 확대를 막지 못한다 — 직접 단다.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { pxPerDay: current, onZoom: zoom, offset: off } = latest.current;
      if (!e.ctrlKey || !zoom) return;
      e.preventDefault();
      const next = wheelZoom(current, e.deltaY);
      if (next === current) return;
      const pointerX = e.clientX - el.getBoundingClientRect().left;
      pendingScroll.current = anchorScroll(el.scrollLeft, pointerX, off, current, next);
      zoom(next);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scrollRef]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const before = shown.current;
    shown.current = pxPerDay;
    if (!el || before === pxPerDay) return;
    el.scrollLeft =
      pendingScroll.current ?? anchorScroll(el.scrollLeft, viewCenter(el.clientWidth, offset), offset, before, pxPerDay);
    pendingScroll.current = null;
  }, [pxPerDay, offset, scrollRef]);
}

/**
 * 배경을 잡고 끌어 화면을 민다(왼쪽·가운데 단추). 4px 를 넘게 움직여야 끌기다 — 그 전에 놓으면 클릭.
 * 부르는 쪽이 어디가 "배경"인지 정하고 `start` 를 부른다. `end` 는 끌었는지 알려 준다(끌었으면 클릭으로 세지 않는다).
 */
export function usePan(scrollRef: React.RefObject<HTMLElement | null>) {
  const pan = useRef<{ id: number; x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const [panning, setPanning] = useState(false);

  return {
    panning,
    /** 끌기를 시작했으면 `true`. */
    start(e: React.PointerEvent): boolean {
      const el = scrollRef.current;
      if (!el || (e.button !== 0 && e.button !== 1)) return false;
      // 끄는 동안 글자가 선택(파랗게 블록)되지 않게, 가운데 단추의 자동 스크롤도 막는다
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      pan.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
      return true;
    },
    /** 이 포인터의 끌기를 처리했으면 `true`. */
    move(e: React.PointerEvent): boolean {
      const p0 = pan.current;
      if (!p0 || p0.id !== e.pointerId) return false;
      const dx = e.clientX - p0.x;
      const dy = e.clientY - p0.y;
      if (!p0.moved && Math.hypot(dx, dy) < 4) return true;
      if (!p0.moved) {
        p0.moved = true;
        setPanning(true);
        // 캡처는 끌기가 확실해진 뒤에 — 누르자마자 잡으면 click 이 상자로 가서 일정표의 줄 고르기가 죽는다
        try {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
        } catch {
          /* 캡처는 편의 */
        }
      }
      const el = scrollRef.current;
      if (el) {
        el.scrollLeft = p0.left - dx;
        el.scrollTop = p0.top - dy;
      }
      return true;
    },
    /** 이 포인터의 끌기가 끝났으면 `{ moved }`, 아니면 `null`. */
    end(e: React.PointerEvent): { moved: boolean } | null {
      const p0 = pan.current;
      if (!p0 || p0.id !== e.pointerId) return null;
      pan.current = null;
      setPanning(false);
      return { moved: p0.moved };
    },
    cancel() {
      pan.current = null;
      setPanning(false);
    },
  };
}
