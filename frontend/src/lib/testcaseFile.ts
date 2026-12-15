import type { TestCase } from "@/lib/api";

export const TESTCASE_FILE_ACCEPT = ".json,.csv,application/json,text/csv";

const TRUTHY = new Set(["true", "1", "yes", "y"]);

function toCase(raw: unknown, index: number): TestCase {
  if (!raw || typeof raw !== "object") throw new Error(`Test case ${index + 1} is not an object`);
  const r = raw as Record<string, unknown>;
  const expected = r.expectedOutput ?? r.output ?? r.expected;
  if (typeof expected !== "string" && typeof expected !== "number") {
    throw new Error(`Test case ${index + 1} is missing expectedOutput`);
  }
  const input = r.input ?? "";
  const hidden = r.hidden;
  return {
    input: String(input),
    expectedOutput: String(expected),
    hidden: typeof hidden === "boolean" ? hidden : TRUTHY.has(String(hidden ?? "").trim().toLowerCase()),
  };
}

function parseJson(text: string): TestCase[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON file");
  }
  const list = Array.isArray(data) ? data : (data as { testCases?: unknown })?.testCases;
  if (!Array.isArray(list)) throw new Error("JSON must be an array of test cases or { \"testCases\": [...] }");
  return list.map(toCase);
}

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

function parseCsv(text: string): TestCase[] {
  const rows = parseCsvRows(text);
  if (rows.length < 2) throw new Error("CSV needs a header row and at least one test case");
  const header = rows[0].map((h) => h.trim());
  const objects = rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
  return objects.map(toCase);
}

export function parseTestCasesFile(fileName: string, text: string): TestCase[] {
  const cases = fileName.toLowerCase().endsWith(".csv") ? parseCsv(text) : parseJson(text);
  if (cases.length === 0) throw new Error("File contains no test cases");
  return cases;
}
