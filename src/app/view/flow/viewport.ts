/**
 * 시간 축 화면(흐름도·일정표)의 이동 — Ctrl+휠 확대·축소, 배경 끌어 밀기.
 *
 * 흐름도에만 있던 것을 일정표도 쓰게 뺐다(2026-11-28). 계산은 `scale.wheelZoom`·`anchorScroll`·`viewCenter`
 * (순수, 테스트)가 하고 여기는 DOM 에 붙이기만 한다.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { anchorScroll, MAX_PX_PER_DAY, MIN_PX_PER_DAY, viewCenter, wheelZoom } from "./scale";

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

  /**
   * 한 프레임 동안 들어온 휠을 모은다(2026-11-30). 예전엔 이벤트마다 배율을 바꿨는데, 고해상도 휠·터치패드는
   * 한 프레임에 이벤트를 여러 개 보낸다 — 다시 그리기 전의 이벤트는 모두 **옛 배율에서** 계산되어 마지막
   * 하나만 남았다(8번 굴려 1번 분량, "굴려도 반응이 없다"). 그리고 이벤트마다 앱 전체를 다시 그렸다.
   * 이제 deltaY 를 더해 두었다가 프레임마다 한 번만 적용한다. 반올림 때문에 배율이 안 바뀐 작은 양은 버리지 않고 이어 쌓는다.
   */
  const acc = useRef<{ delta: number; pointerX: number; frame: number | null }>({ delta: 0, pointerX: 0, frame: null });

  // React 의 onWheel 은 passive 라 브라우저 확대를 막지 못한다 — 직접 단다.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const flush = () => {
      const a = acc.current;
      a.frame = null;
      const { pxPerDay: current, onZoom: zoom, offset: off } = latest.current;
      if (!zoom) {
        a.delta = 0;
        return;
      }
      const next = wheelZoom(current, a.delta);
      if (next === current) {
        // 한계에 닿았으면 더 쌓을 이유가 없다. 아니면 다음 휠과 합쳐 한 걸음이 되게 남긴다
        if (current <= MIN_PX_PER_DAY || current >= MAX_PX_PER_DAY) a.delta = 0;
        return;
      }
      a.delta = 0;
      pendingScroll.current = anchorScroll(el.scrollLeft, a.pointerX, off, current, next);
      zoom(next);
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey || !latest.current.onZoom) return;
      e.preventDefault();
      const a = acc.current;
      a.delta += e.deltaY;
      a.pointerX = e.clientX - el.getBoundingClientRect().left;
      if (a.frame === null) a.frame = requestAnimationFrame(flush);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      if (acc.current.frame !== null) cancelAnimationFrame(acc.current.frame);
      acc.current.frame = null;
    };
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
