import { describe, expect, it } from "vitest";

import { parseTestCasesFile } from "@/lib/testcaseFile";

describe("parseTestCasesFile", () => {
  it("parses a JSON array", () => {
    const text = JSON.stringify([
      { input: "1 2", expectedOutput: "3" },
      { input: "5 5", output: "10", hidden: true },
    ]);
    expect(parseTestCasesFile("cases.json", text)).toEqual([
      { input: "1 2", expectedOutput: "3", hidden: false },
      { input: "5 5", expectedOutput: "10", hidden: true },
    ]);
  });

  it("parses a JSON object with testCases", () => {
    const text = JSON.stringify({ testCases: [{ input: "a", expectedOutput: "b" }] });
    expect(parseTestCasesFile("x.json", text)).toHaveLength(1);
  });

  it("parses CSV with quoted multiline fields", () => {
    const text = 'input,expectedOutput,hidden\n"1\n2","a,b",false\n3,"say ""hi""",yes\n';
    expect(parseTestCasesFile("cases.csv", text)).toEqual([
      { input: "1\n2", expectedOutput: "a,b", hidden: false },
      { input: "3", expectedOutput: 'say "hi"', hidden: true },
    ]);
  });

  it("rejects bad files", () => {
    expect(() => parseTestCasesFile("x.json", "{nope")).toThrow("Invalid JSON file");
    expect(() => parseTestCasesFile("x.json", "[]")).toThrow("no test cases");
    expect(() => parseTestCasesFile("x.json", '[{"input":"1"}]')).toThrow("missing expectedOutput");
    expect(() => parseTestCasesFile("x.csv", "input,expectedOutput\n")).toThrow("header row");
  });
});
