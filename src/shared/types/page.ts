import type { Field } from "./field";
import type { MechanismInstance } from "./mechanism";
import type { PageDoodle } from "./doodle";
import type { PageLayout } from "./layout";

export const PAGE_STATUSES = [
  "draft",
  "missing-assets",
  "needs-confirmation",
  "preview-ready",
] as const;
export type PageStatus = (typeof PAGE_STATUSES)[number];

export type Page = {
  id: string;
  order: number;
  title: Field<string>;
  chapter: Field<string>;
  story: Field<string>;
  assetIds: string[];
  doodles?: PageDoodle[];
  layout?: PageLayout;
  mechanism: MechanismInstance;
  visualNote?: Field<string>;
  creatorNote?: Field<string>;
  createdAt: string;
  updatedAt: string;
};
