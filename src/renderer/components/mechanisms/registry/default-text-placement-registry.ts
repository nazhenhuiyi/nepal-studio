import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Page,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

export function getMechanismDefaultTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement | null {
  return (
    getMechanismTemplate(page.mechanism.templateId)?.defaultTextPlacement?.(
      binding,
      page
    ) ?? null
  );
}
