/**
 * core 가 던져도 화면이 백지가 되지 않게 한다.
 *
 * `core` 는 잘못된 입력에 대해 조용히 틀린 답을 주는 대신 던지도록 만들었다. 그건 옳지만,
 * 그 예외가 그대로 올라오면 React 가 트리를 통째로 버려서 사용자는 흰 화면만 본다.
 * 던지는 쪽을 무르게 하는 대신 여기서 받는다.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** "예시로 다시 시작" 같은 회복 경로. 없으면 새로고침만 안내한다. */
  onReset?: () => void;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[Cairn] 화면을 그리다 실패했다", error, info.componentStack);
  }

  private reset = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <main
        style={{
          font: '13.5px/1.6 "Segoe UI Variable Text", "Segoe UI", "Malgun Gothic", sans-serif',
          color: "#111A23",
          background: "#EDF0F3",
          minHeight: "100vh",
          padding: "48px 24px",
        }}
      >
        <div
          style={{
            maxWidth: 640,
            margin: "0 auto",
            background: "#fff",
            border: "1px solid #E8C9C4",
            borderRadius: 8,
            padding: "20px 22px",
          }}
        >
          <h1 style={{ fontSize: 16, margin: "0 0 6px", color: "#B3402F" }}>
            문서를 그리지 못했다
          </h1>
          <p style={{ margin: "0 0 14px", color: "#4C5A67" }}>
            열려던 문서나 방금 바꾼 값이 계산을 통과하지 못했습니다. 파일은 그대로 있습니다 —
            아무것도 덮어쓰지 않았습니다.
          </p>
          <pre
            style={{
              margin: "0 0 16px",
              padding: "10px 12px",
              background: "#F6F8FA",
              border: "1px solid #E7EBEF",
              borderRadius: 6,
              fontSize: 12,
              whiteSpace: "pre-wrap",
              color: "#4C5A67",
            }}
          >
            {error.message}
          </pre>
          <button
            onClick={this.reset}
            style={{
              border: "1px solid #D4DAE1",
              borderRadius: 5,
              background: "#fff",
              padding: "6px 13px",
              font: "inherit",
              color: "#4C5A67",
              cursor: "pointer",
            }}
          >
            예시 프로젝트로 다시 시작
          </button>
        </div>
      </main>
    );
  }
}
