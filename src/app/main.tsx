import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ErrorBoundary } from "./view/ErrorBoundary";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* 회복은 App 을 새로 마운트하는 것으로 한다 — 문서 상태가 초기값으로 돌아간다 */}
    <ErrorBoundary onReset={() => window.location.reload()}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
