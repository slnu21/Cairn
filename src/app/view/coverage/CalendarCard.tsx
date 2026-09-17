/**
 * 캘린더 — 근무일 패턴과 휴일.
 *
 * `holidays` 는 v0.1 부터 스키마에 있었지만 채울 UI 가 없어 늘 비어 있었다. 설·추석 연휴를 근무일로
 * 세면 연휴를 낀 일정이 낙관적으로 나온다. 여기서 주간 패턴을 토글하고 휴일을 더하고, 한국 공휴일
 * 표를 한 번에 넣는다.
 *
 * 문서를 바꾸는 규칙은 `core/edit.updateCalendar` 에 있다. 여기서는 부르기만 한다.
 */

import { useState } from "react";
import { calendarOf, type CairnDoc } from "../../core/doc";
import { isPlainDate, weekdayIndex, type PlainDate } from "../../core/date";
import { addHolidays, removeHoliday, updateCalendar } from "../../core/edit";
import { KR_HOLIDAY_YEARS, KR_PUBLIC_HOLIDAYS, krHolidayDates } from "../../core/holidays/kr";
import { T } from "../theme";

export interface CalendarCardProps {
  doc: CairnDoc;
  apply: (fn: () => CairnDoc) => boolean;
  choice: (active: boolean) => React.CSSProperties;
}

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"] as const;

/** 공휴일 표의 이름. 손으로 넣은 날은 이름이 없다. */
const HOLIDAY_NAME = new Map<PlainDate, string>(
  KR_HOLIDAY_YEARS.flatMap((y) => KR_PUBLIC_HOLIDAYS[y].map((h) => [h.date, h.name] as const)),
);

export function CalendarCard({ doc, apply, choice }: CalendarCardProps) {
  const cal = calendarOf(doc);
  const [adding, setAdding] = useState("");

  const toggleDay = (i: number) => {
    const mask = cal.weekMask.split("");
    mask[i] = mask[i] === "1" ? "0" : "1";
    apply(() => updateCalendar(doc, { weekMask: mask.join("") }));
  };

  const addOne = () => {
    if (!isPlainDate(adding)) return;
    if (apply(() => addHolidays(doc, [adding]))) setAdding("");
  };

  const krDates = krHolidayDates(KR_HOLIDAY_YEARS, cal.weekMask);
  const missingKr = krDates.filter((d) => !cal.holidays.includes(d));
  // 연도별로 묶어 보인다 — 서른 개를 한 줄로 늘어놓으면 어느 해인지 안 보인다
  const byYear = new Map<string, PlainDate[]>();
  for (const h of cal.holidays) {
    const y = h.slice(0, 4);
    byYear.set(y, [...(byYear.get(y) ?? []), h]);
  }

  return (
    <>
      <h2 style={{ fontSize: 14, margin: "0 0 4px", letterSpacing: "-0.015em" }}>캘린더</h2>
      <p style={{ color: T.ink2, fontSize: 12.5, maxWidth: 800, margin: "0 0 12px" }}>
        근무일 기간과 여유일은 이 캘린더로 셉니다. 휴일이 비어 있으면 <b style={{ color: T.ink }}>설·추석 연휴도 근무일로 세어</b>{" "}
        연휴를 낀 일정이 낙관적으로 나옵니다. 달력일(외부 리드타임)은 영향을 받지 않습니다.
      </p>

      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, marginBottom: 18, padding: "12px 14px", display: "grid", gridTemplateColumns: "auto 1fr", gap: "14px 28px" }}>
        <div>
          <div style={{ fontSize: 12, color: T.ink3, marginBottom: 6 }}>근무일</div>
          <div style={{ display: "flex" }}>
            {WEEKDAYS.map((label, i) => {
              const on = cal.weekMask[i] === "1";
              return (
                <button
                  key={label}
                  onClick={() => toggleDay(i)}
                  aria-pressed={on}
                  aria-label={`${label}요일 근무`}
                  style={{
                    ...choice(on),
                    borderLeft: i === 0 ? undefined : "none",
                    borderRadius: i === 0 ? "5px 0 0 5px" : i === 6 ? "0 5px 5px 0" : 0,
                    width: 34,
                    padding: "3px 0",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 11.5, color: T.ink3, marginTop: 6 }}>
            주 {cal.weekMask.split("").filter((c) => c === "1").length}일
          </div>
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: T.ink3 }}>휴일 {cal.holidays.length}일</span>
            <span style={{ display: "flex", gap: 6, marginLeft: "auto", alignItems: "center" }}>
              <input
                type="date"
                value={adding}
                aria-label="휴일 추가"
                onChange={(e) => setAdding(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addOne();
                }}
                style={{ border: `1px solid ${T.rule}`, borderRadius: 5, padding: "2px 6px", font: "inherit", fontSize: 12 }}
              />
              <button onClick={addOne} disabled={!isPlainDate(adding)} style={{ ...choice(false), borderRadius: 5 }}>
                + 휴일
              </button>
              <button
                onClick={() => apply(() => addHolidays(doc, missingKr))}
                disabled={missingKr.length === 0}
                style={{ ...choice(false), borderRadius: 5 }}
                title="내장 표의 공휴일 중 아직 없는 날을 넣습니다. 주말과 겹치는 날은 뺍니다"
              >
                한국 공휴일 {KR_HOLIDAY_YEARS.join("·")} 넣기{missingKr.length > 0 ? ` (${missingKr.length})` : ""}
              </button>
            </span>
          </div>

          {cal.holidays.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12.5, color: T.critical }}>휴일이 없습니다 — 공휴일을 넣지 않으면 연휴가 근무일로 잡힙니다.</p>
          ) : (
            [...byYear.entries()].map(([year, dates]) => (
              <div key={year} style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center", marginBottom: 4 }}>
                <span style={{ fontSize: 11.5, color: T.ink3, width: 36 }}>{year}</span>
                {dates.map((d) => {
                  const name = HOLIDAY_NAME.get(d);
                  return (
                    <span
                      key={d}
                      title={`${d}${name ? ` · ${name}` : ""} (${WEEKDAYS[weekdayIndex(d)]})`}
                      style={{ display: "inline-flex", alignItems: "center", gap: 3, border: `1px solid ${T.rule}`, borderRadius: 20, padding: "1px 4px 1px 8px", fontSize: 11.5, color: T.ink2, background: T.surfaceAlt }}
                    >
                      {d.slice(5).replace("-", "/")}
                      {name && <span style={{ color: T.ink3 }}>{name.replace(" 대체공휴일", "(대체)").replace(" 연휴", "")}</span>}
                      <button
                        onClick={() => apply(() => removeHoliday(doc, d))}
                        aria-label={`휴일 ${d} 빼기`}
                        style={{ border: "none", background: "none", color: T.ink3, cursor: "pointer", padding: "0 2px", font: "inherit", fontSize: 11 }}
                      >
                        ✕
                      </button>
                    </span>
                  );
                })}
              </div>
            ))
          )}
          <p style={{ margin: "6px 0 0", fontSize: 11.5, color: T.ink3 }}>
            내장 표는 「관공서의 공휴일에 관한 규정」 기준이며 대체공휴일을 포함합니다. 임시공휴일·선거일은 정부 고시로 확인하세요.
            회사 휴무일(창립기념일·여름휴가)은 위에서 직접 더합니다.
          </p>
        </div>
      </div>
    </>
  );
}
