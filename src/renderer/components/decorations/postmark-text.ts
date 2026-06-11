export function limitPostmarkText(text: string | undefined) {
  return Array.from(text?.trim() ?? "").slice(0, 16).join("");
}

export function defaultPostmarkDateText(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}.${month}.${day}`;
}

export function postmarkTextFontSize(text: string, height: number) {
  const length = Array.from(text).length;
  const base = height * 0.052;
  const scale =
    length > 14
      ? 0.74
      : length > 12
        ? 0.82
        : length > 10
          ? 0.9
          : 1;

  return Math.max(7, Math.min(28, Math.round(base * scale)));
}
