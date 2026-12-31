import { describe, expect, it } from "vitest";
import {
  containsMathNotation,
  latexToMathML,
  splitMathSegments,
} from "./latexToHtml";

describe("LaTeX to native MathML renderer", () => {
  it("splits mixed Korean text, inline math, and block math accurately", () => {
    const input = "힘은 $F = \\frac{\\Delta p}{\\Delta t}$이고, $$a^2 + b^2 = c^2$$가 성립한다.";
    const segments = splitMathSegments(input);
    expect(segments).toHaveLength(5);
    expect(segments[0]).toEqual({ type: "text", content: "힘은 " });
    expect(segments[1]).toEqual({
      type: "inline_math",
      content: "F = \\frac{\\Delta p}{\\Delta t}",
    });
    expect(segments[3]).toEqual({ type: "block_math", content: "a^2 + b^2 = c^2" });
    expect(containsMathNotation(input)).toBe(true);
    expect(containsMathNotation("일반 한글 문장에는 수식이 없습니다.")).toBe(false);
  });

  it("converts fractions, square roots, scripts, and symbols into valid MathML", () => {
    const frac = latexToMathML("\\frac{3}{8}");
    expect(frac).toContain("<mfrac>");
    expect(frac).toContain("<mn>3</mn>");
    expect(frac).toContain("<mn>8</mn>");

    const root = latexToMathML("\\sqrt{x^2 + 1}");
    expect(root).toContain("<msqrt>");
    expect(root).toContain("<msup>");

    const chem = latexToMathML("\\text{C}_{12}\\text{H}_{22}\\text{O}_{11}");
    expect(chem).toContain("<msub>");
    expect(chem).toContain("<mtext>C</mtext>");
  });

  it("escapes raw HTML tags to prevent XSS injection", () => {
    const malicious = latexToMathML("\\text{<script>alert(1)</script>}");
    expect(malicious).not.toContain("<script>");
    expect(malicious).toContain("&lt;script&gt;");
  });
});
