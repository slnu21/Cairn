import { describe, expect, it } from "vitest";
import {
  canRedo,
  canUndo,
  initHistory,
  pushHistory,
  redo,
  undo,
  type History,
} from "./history";

const seq = (h: History<string>) => [...h.past, `[${h.present}]`, ...h.future].join(" ");

describe("initHistory", () => {
  it("처음에는 되돌릴 것도 다시 갈 곳도 없다", () => {
    const h = initHistory("a");
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
    expect(h.present).toBe("a");
  });
});

describe("pushHistory", () => {
  it("걸음을 쌓는다", () => {
    let h = initHistory("a");
    h = pushHistory(h, "b");
    h = pushHistory(h, "c");
    expect(seq(h)).toBe("a b [c]");
  });

  it("같은 값이면 아무 일도 하지 않는다 — 화면이 같은 문서를 다시 넘기는 일이 흔하다", () => {
    const h = initHistory("a");
    expect(pushHistory(h, "a")).toBe(h);
  });

  it("한도를 넘으면 오래된 것부터 버린다", () => {
    let h = initHistory("0");
    for (let i = 1; i <= 5; i++) h = pushHistory(h, String(i), { limit: 3 });
    expect(h.past).toHaveLength(3);
    expect(seq(h)).toBe("2 3 4 [5]");
  });

  it("새로 편집하면 다시 갈 곳을 버린다", () => {
    let h = initHistory("a");
    h = pushHistory(h, "b");
    h = undo(h);
    expect(canRedo(h)).toBe(true);
    h = pushHistory(h, "c");
    expect(canRedo(h)).toBe(false);
    expect(seq(h)).toBe("a [c]");
  });
});

describe("pushHistory — 합치기", () => {
  const opts = (key: string, at: number) => ({ key, at, window: 700 });

  it("같은 칸을 이어 고치면 한 걸음이다 — 글자마다 쌓이면 되돌리기가 헛돈다", () => {
    let h = initHistory("");
    h = pushHistory(h, "이", opts("name:A1", 0));
    h = pushHistory(h, "이름", opts("name:A1", 200));
    h = pushHistory(h, "이름표", opts("name:A1", 400));
    expect(h.past).toHaveLength(1);
    expect(undo(h).present).toBe("");
  });

  it("창을 넘기면 새 걸음이다", () => {
    let h = initHistory("");
    h = pushHistory(h, "가", opts("name:A1", 0));
    h = pushHistory(h, "가나", opts("name:A1", 5000));
    expect(h.past).toHaveLength(2);
    expect(undo(h).present).toBe("가");
  });

  it("칸이 다르면 합치지 않는다", () => {
    let h = initHistory("");
    h = pushHistory(h, "a", opts("name:A1", 0));
    h = pushHistory(h, "b", opts("notes:A1", 100));
    expect(h.past).toHaveLength(2);
  });

  it("키가 없으면 언제나 새 걸음이다 — 버튼 한 번, 끌기 한 번은 합치면 안 된다", () => {
    let h = initHistory("a");
    h = pushHistory(h, "b", { at: 0 });
    h = pushHistory(h, "c", { at: 10 });
    expect(h.past).toHaveLength(2);
  });

  it("첫 걸음은 합치지 않는다 — 되돌릴 자리가 사라진다", () => {
    let h = initHistory("");
    h = pushHistory(h, "가", opts("name:A1", 0));
    h = pushHistory(h, "가나", opts("name:A1", 100));
    expect(canUndo(h)).toBe(true);
    expect(undo(h).present).toBe("");
  });
});

describe("undo · redo", () => {
  it("되돌리고 다시 간다", () => {
    let h = initHistory("a");
    h = pushHistory(h, "b");
    h = pushHistory(h, "c");

    h = undo(h);
    expect(seq(h)).toBe("a [b] c");
    h = undo(h);
    expect(seq(h)).toBe("[a] b c");
    expect(canUndo(h)).toBe(false);

    h = redo(h);
    expect(seq(h)).toBe("a [b] c");
    h = redo(h);
    expect(seq(h)).toBe("a b [c]");
    expect(canRedo(h)).toBe(false);
  });

  it("끝에서 더 가라고 하면 그대로 있는다", () => {
    const h = initHistory("a");
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });

  it("되돌린 뒤의 타이핑은 합쳐지지 않는다 — 되돌려 놓은 상태를 덮어쓰면 안 된다", () => {
    let h = initHistory("");
    h = pushHistory(h, "가", { key: "name:A1", at: 0 });
    h = undo(h);
    h = pushHistory(h, "나", { key: "name:A1", at: 100 });
    expect(undo(h).present).toBe("");
  });

  it("원본 이력을 건드리지 않는다", () => {
    const h = pushHistory(initHistory("a"), "b");
    const before = seq(h);
    undo(h);
    redo(h);
    pushHistory(h, "c");
    expect(seq(h)).toBe(before);
  });
});
