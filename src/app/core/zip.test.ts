import { describe, expect, it } from "vitest";
import { crc32, unzipStored, zip } from "./zip";

describe("stored zip", () => {
  it("CRC-32 표준 확인값", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it("쓴 것을 그대로 다시 읽는다 — 한글 경로·빈 파일 포함", () => {
    const bytes = zip([
      { path: "a.txt", data: "hello" },
      { path: "폴더/한글.xml", data: "<x>값</x>" },
      { path: "empty", data: new Uint8Array() },
    ]);
    // 로컬 헤더 시그니처로 시작한다(PK\x03\x04)
    expect([...bytes.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const files = unzipStored(bytes);
    const dec = new TextDecoder();
    expect([...files.keys()]).toEqual(["a.txt", "폴더/한글.xml", "empty"]);
    expect(dec.decode(files.get("폴더/한글.xml"))).toBe("<x>값</x>");
    expect(files.get("empty")!.length).toBe(0);
  });

  it("같은 입력은 같은 바이트 — 시각을 넣지 않는다", () => {
    const e = [{ path: "x", data: "1" }];
    expect(zip(e)).toEqual(zip(e));
  });
});

describe("엑셀이 여는 zip (2026-11-30 실측)", () => {
  it("끝 레코드의 중앙 디렉터리 크기가 실제와 같다 — 12바이트 어긋나면 .NET 은 열고 엑셀은 못 연다", () => {
    const bytes = zip([{ path: "a", data: "1" }, { path: "bb", data: "22" }]);
    const view = new DataView(bytes.buffer);
    const eocd = bytes.length - 22;
    const size = view.getUint32(eocd + 12, true);
    const offset = view.getUint32(eocd + 16, true);
    expect(offset + size).toBe(eocd);
  });

  it("읽는 쪽도 크기가 틀린 zip 은 거절한다", () => {
    const bytes = zip([{ path: "a", data: "1" }]);
    const view = new DataView(bytes.buffer);
    view.setUint32(bytes.length - 22 + 12, 999, true);
    expect(() => unzipStored(bytes)).toThrow(/중앙 디렉터리 크기/);
  });
});