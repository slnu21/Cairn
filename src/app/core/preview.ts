/**
 * 옮기기 미리보기 — **확정하기 전에 무엇이 밀리는지 먼저 보여주기 위한 계산.**
 *
 * 이 앱이 하려는 말은 "이게 밀리면 다 밀린다"인데, 실제로 밀려 본 뒤에야 알 수 있으면
 * 그 말은 사후 통보다. 그래서 **후보 문서(원본을 건드리지 않은 복사본)에 `schedule()` 을
 * 돌려 지금 일정과 비교**하고, 사용자가 놓을 때만 후보를 실제 문서로 삼는다.
 *
 * 여기서 문서를 바꾸는 일은 `edit.updateActivity` 에 맡긴다 — 규칙이 두 곳에 생기면 안 된다.
 */

import { nextWorkday, workdaySlack } from "./calendar";
import { compareDates, type PlainDate } from "./date";
import { DecisionError } from "./decisions";
import { calendarOf, type CairnDoc } from "./doc";
import { updateActivity } from "./edit";
import { schedule, type ScheduleOptions, type ScheduleResult } from "./schedule";

/** 끌린 활동 때문에 착수일이 움직인 다른 활동 하나. */
export interface MoveShift {
  activityId: string;
  /** 근무일 단위. 양수면 밀리고 음수면 당겨진다. 총여유와 같은 단위로 읽힌다. */
  days: number;
  from: PlainDate;
  to: PlainDate;
}

export interface MovePreview {
  activityId: string;
  /** 사용자가 끌어다 놓으려는 착수일. */
  requested: PlainDate;
  /**
   * 실제로 앉는 착수일. 선행·근무일 때문에 요청대로 안 되는 일이 흔하다 —
   * **요청한 자리가 아니라 앉는 자리를 그린다.** 안 그러면 놓는 순간 막대가 튄다.
   */
  effective: PlainDate;
  /**
   * **선행 때문에** 요청보다 뒤에 앉았는가.
   *
   * 주말에 놓아서 다음 근무일로 밀린 것과 구분한다 — 둘을 한 깃발로 묶으면
   * 토요일에 놓을 때마다 "선행에 막혔다"고 거짓말을 한다(브라우저에서 잡았다).
   */
  blocked: boolean;
  /** 요청한 날이 근무일이 아니어서 다음 근무일로 밀렸는가. */
  snapped: boolean;
  /** 문서가 실제로 달라지는가. 아니면 놓아도 아무 일이 없어야 한다. */
  changed: boolean;
  /** 끌린 활동을 **뺀** 나머지 중 착수일이 움직인 것들. */
  shifted: MoveShift[];
  /** 프로젝트 종료가 며칠(근무일) 밀리는가. 음수면 당겨진다. */
  finishDelta: number;
  /** 이 이동으로 총여유가 0 이하가 되는 활동 — 새로 임계경로에 오른다. */
  newlyCritical: string[];
  /** 이 이동으로 목표일을 넘기게 되는 활동. 가장 큰 소리로 말해야 하는 것. */
  newlyOverdue: string[];
  /** 확정하면 이걸 그대로 쓴다. */
  next: CairnDoc;
  /** 후보 일정. 고스트를 그릴 때 쓴다. */
  nextResult: ScheduleResult;
}

/**
 * 착수 제약을 걸지 **말지**를 정한다.
 *
 * 제약 없이도 그 날 시작한다면 제약을 걸지 않는다 — 아무 일도 하지 않는 `SNET` 이
 * 문서에 쌓이면 나중에 왜 여기 있는지 아무도 모른다. 왼쪽 끝까지 끌면 제약이 풀린다.
 */
function candidateDoc(doc: CairnDoc, activityId: string, requested: PlainDate): CairnDoc {
  const freed = doc.activities.some((a) => a.id === activityId && a.constraint)
    ? updateActivity(doc, activityId, { constraint: null })
    : doc;
  const natural = schedule(freed).byId[activityId];
  if (natural && compareDates(requested, natural.es) <= 0) return freed;
  return updateActivity(freed, activityId, { constraint: { type: "SNET", date: requested } });
}

/**
 * 활동 하나를 `requested` 날짜로 옮기면 무슨 일이 생기는지 계산한다. **원본은 그대로 둔다.**
 *
 * `result` 는 지금 화면이 쓰고 있는 일정을 그대로 넘긴다 — 여기서 다시 계산하면
 * 옵션(오늘 날짜 등)이 갈려서 "밀렸다"가 화면과 어긋날 수 있다.
 */
export function previewMove(
  doc: CairnDoc,
  result: ScheduleResult,
  activityId: string,
  requested: PlainDate,
  options: ScheduleOptions = {},
): MovePreview {
  const activity = doc.activities.find((a) => a.id === activityId);
  if (!activity) throw new DecisionError(`활동을 찾을 수 없다: ${activityId}`);
  const before = result.byId[activityId];
  // 해당없음이거나 순환에 걸린 활동은 일정에 없다 — 옮길 자리가 없다.
  if (!before) throw new DecisionError(`일정에 없는 활동은 옮길 수 없다: ${activityId}`);

  const cal = calendarOf(doc);
  const next = candidateDoc(doc, activityId, requested);
  const nextResult = schedule(next, options);
  const after = nextResult.byId[activityId] ?? before;

  const shifted: MoveShift[] = [];
  const newlyCritical: string[] = [];
  const newlyOverdue: string[] = [];

  for (const id of result.order) {
    const a = result.byId[id];
    const b = nextResult.byId[id];
    if (!b) continue;
    if (id !== activityId && a.es !== b.es) {
      shifted.push({ activityId: id, days: workdaySlack(cal, a.es, b.es), from: a.es, to: b.es });
    }
    if (a.totalFloat > 0 && b.totalFloat <= 0) newlyCritical.push(id);
    if (a.totalFloat >= 0 && b.totalFloat < 0) newlyOverdue.push(id);
  }

  // 요청한 날이 주말·휴일이면 일정은 다음 근무일로 스냅한다. 그건 막힌 것이 아니다.
  const snappedStart = nextWorkday(cal, requested);

  return {
    activityId,
    requested,
    effective: after.es,
    blocked: compareDates(after.es, snappedStart) > 0,
    snapped: snappedStart !== requested,
    // 달라질 수 있는 것은 끌린 활동의 제약 하나뿐이다. 같은 날로 다시 놓으면 변화 없음.
    changed:
      JSON.stringify(next.activities.find((a) => a.id === activityId)?.constraint) !==
      JSON.stringify(activity.constraint),
    shifted,
    finishDelta: workdaySlack(cal, result.projectFinish, nextResult.projectFinish),
    newlyCritical,
    newlyOverdue,
    next,
    nextResult,
  };
}

/** 미리보기 한 줄 요약. 화면 세 곳에서 같은 문장을 쓰려고 여기 둔다. */
export function describeMove(preview: MovePreview): string {
  const parts: string[] = [];
  if (preview.blocked) parts.push("선행에 막혀 더 당길 수 없다");
  else if (preview.snapped) parts.push("근무일이 아니라 다음 근무일로");
  if (preview.shifted.length > 0) parts.push(`${preview.shifted.length}건이 따라 움직인다`);
  if (preview.finishDelta > 0) parts.push(`종료 ${preview.finishDelta}일 밀림`);
  else if (preview.finishDelta < 0) parts.push(`종료 ${-preview.finishDelta}일 당김`);
  if (preview.newlyOverdue.length > 0) parts.push(`목표일 초과 ${preview.newlyOverdue.length}건`);
  else if (preview.newlyCritical.length > 0) parts.push(`새 임계경로 ${preview.newlyCritical.length}건`);
  if (parts.length === 0) parts.push(preview.changed ? "따라 움직이는 활동 없음" : "변화 없음");
  return parts.join(" · ");
}
