import { csvFileName, formatCsvDate, toCsv } from "../../src/lib/csv";

test("escapes commas, quotes and new lines", () => {
  expect(toCsv(["Name", "Note"], [["Ada, Lovelace", 'Said "hi"\nthen left']])).toBe(
    'Name,Note\r\n"Ada, Lovelace","Said ""hi""\nthen left"'
  );
});

test("keeps phone numbers but neutralises spreadsheet formulas", () => {
  expect(toCsv(["A"], [["+2348012345678"], ["=HYPERLINK(\"x\")"], ["@SUM(1)"], ["-cmd"]])).toBe(
    "A\r\n+2348012345678\r\n\"'=HYPERLINK(\"\"x\"\")\"\r\n'@SUM(1)\r\n'-cmd"
  );
});

test("empty values become blank cells", () => {
  expect(toCsv(["A", "B", "C"], [[null, undefined, 0]])).toBe("A,B,C\r\n,,0");
});

test("file names and Lagos dates", () => {
  expect(csvFileName("The Personal Branding Workshop paid registrations", new Date("2026-11-17T10:00:00Z")))
    .toBe("the-personal-branding-workshop-paid-registrations-2026-11-17.csv");
  expect(formatCsvDate("2026-11-17T23:30:00Z")).toBe("18/11/2026, 00:30");
  expect(formatCsvDate(null)).toBe("");
});
