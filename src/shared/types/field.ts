export type Origin = "user" | "ai";

export type Field<T> = {
  value: T;
  origin: Origin;
  confirmedByUser: boolean;
  sourceIds?: string[];
};

