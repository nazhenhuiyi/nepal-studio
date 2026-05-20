export const ORIGINS = ["user", "ai"] as const;
export type Origin = (typeof ORIGINS)[number];

export type Field<T> = {
  value: T;
  origin: Origin;
  confirmedByUser: boolean;
  sourceIds?: string[];
};
