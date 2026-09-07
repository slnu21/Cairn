/**
 * v0.1은 화면이 아니라 core를 세우는 단계다. 이 화면은 UI가 아니라 **점검판**이다 —
 * 예시 프로젝트에 스케줄러를 돌려 ES/EF/LS/LF/총여유와 임계경로, 커버리지 집계를
 * 그대로 펼쳐 보여준다. 흐름 지도는 v0.3에서 이 자리를 대체한다.
 */
export function App() {
  return (
    <main style={{ font: '14px "Segoe UI", "Malgun Gothic", sans-serif', padding: 24 }}>
      <h1 style={{ fontSize: 18, margin: "0 0 8px" }}>Cairn</h1>
      <p style={{ color: "#55636F" }}>core 점검판은 스케줄러가 들어온 뒤 이 자리에 붙는다.</p>
    </main>
  );
}
