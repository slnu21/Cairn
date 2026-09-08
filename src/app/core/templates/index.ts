/**
 * 내장 템플릿.
 *
 * **이 도구의 실제 품질은 여기 담긴 항목의 품질이다.** 코드가 아니라 이 목록이
 * "이 종류의 프로젝트에서 챙겨야 할 것"을 안다. 쓰다가 빠진 게 보이면 여기에 넣는다.
 */

import type { ProjectTemplate } from "../template";
import { EQUIPMENT_INTRO_TEMPLATE } from "./equipmentIntro";
import { NEW_PRODUCT_TEMPLATE } from "./newProduct";
import { OUTSOURCING_TEMPLATE } from "./outsourcing";
import { POC_TEMPLATE } from "./poc";
import { SI_TEMPLATE } from "./systemIntegration";

export { EQUIPMENT_INTRO_TEMPLATE, NEW_PRODUCT_TEMPLATE, OUTSOURCING_TEMPLATE, POC_TEMPLATE, SI_TEMPLATE };

export const BUILT_IN_TEMPLATES: readonly ProjectTemplate[] = [
  EQUIPMENT_INTRO_TEMPLATE,
  SI_TEMPLATE,
  NEW_PRODUCT_TEMPLATE,
  POC_TEMPLATE,
  OUTSOURCING_TEMPLATE,
];

export function findBuiltInTemplate(id: string | undefined): ProjectTemplate | undefined {
  return id ? BUILT_IN_TEMPLATES.find((t) => t.id === id) : undefined;
}
