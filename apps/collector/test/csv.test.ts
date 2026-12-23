// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";

describe("csv export", () => {
  it("quotes delimiters and neutralizes spreadsheet formulas in untrusted text", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell('=HYPERLINK("https://evil.test","x")')).toBe(
      '"\'=HYPERLINK(""https://evil.test"",""x"")"'
    );
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("/blog/post")).toBe("/blog/post");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
  });

  it("joins rows with CRLF", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n");
  });
});
