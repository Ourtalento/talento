export type CsvValue = string | number | boolean | null | undefined;

// Cells starting with these can run as formulas when the file is opened in
// Excel or Google Sheets, so they are prefixed with a quote. Phone numbers
// like +2348012345678 are left alone.
function neutralizeFormula(value: string) {
  if (/^[=@\t\r]/.test(value) || /^[+-][^\d\s]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function escapeCell(value: CsvValue) {
  if (value === null || value === undefined) return "";
  const text = neutralizeFormula(String(value));
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: CsvValue[][]) {
  return [headers, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");
}

export function csvFileName(name: string, date = new Date()) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "export"}-${date.toISOString().slice(0, 10)}.csv`;
}

export function formatCsvDate(value: string | Date | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function downloadCsv(fileName: string, headers: string[], rows: CsvValue[][]) {
  // The BOM makes Excel read the file as UTF-8 (names with accents, ₦, etc.).
  const blob = new Blob(["﻿", toCsv(headers, rows)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
