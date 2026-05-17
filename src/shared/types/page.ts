import type { Field } from "./field";
import type { MechanismInstance } from "./mechanism";
import type { PageDoodle } from "./doodle";

export type PageStatus =
  | "draft"
  | "missing-assets"
  | "needs-confirmation"
  | "preview-ready";

export type Page = {
  id: string;
  order: number;
  title: Field<string>;
  chapter: Field<string>;
  story: Field<string>;
  assetIds: string[];
  caption?: Field<string>;
  hiddenNote?: Field<string>;
  doodles?: PageDoodle[];
  mechanism: MechanismInstance;
  visualNote?: Field<string>;
  creatorNote?: Field<string>;
  status: PageStatus;
  createdAt: string;
  updatedAt: string;
};
