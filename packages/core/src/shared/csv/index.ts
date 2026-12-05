/**
 * CSV in the format Brazilian spreadsheets open with a double click: `;` separator, CRLF line
 * breaks and a UTF-8 BOM so accents survive Excel.
 */
export type CsvCell = string | number | null;

const escapeCell = (cell: CsvCell): string => {
  if (cell === null) return "";
  let text = String(cell);
  // a leading =, +, - or @ would run as a formula in Excel (CSV injection)
  if (typeof cell === "string" && /^[=+\-@\t\r]/.test(text) && !/^-\d+(,\d+)?$/.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCsv(header: string[], rows: CsvCell[][]): string {
  return "﻿" + [header, ...rows].map((r) => r.map(escapeCell).join(";")).join("\r\n") + "\r\n";
}

/** 123456 -> "1234,56" (no currency sign, so spreadsheets read it as a number). */
export function centsToDecimalBr(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(cents));
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}
