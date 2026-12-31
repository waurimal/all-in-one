/**
 * Lightweight, zero-dependency, XSS-safe LaTeX-to-MathML renderer for Korean K-12 STEM grading.
 * Uses native HTML5 MathML (Baseline Widely Available since 2023) so mathematical notation
 * renders crisply with proper fractions, square roots, superscripts, subscripts, and screen-reader semantics.
 */

export interface MathSegment {
  type: "text" | "inline_math" | "block_math";
  content: string;
}

export function splitMathSegments(input: string): MathSegment[] {
  if (!input) return [];
  const segments: MathSegment[] = [];
  // Matches $$...$$ (block) or $...$ (inline, not empty, no unescaped newline)
  const regex = /(\$\$[\s\S]+?\$\$|\$(?!\s)([^$\n]+?)(?<!\s)\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", content: input.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith("$$") && raw.endsWith("$$")) {
      segments.push({ type: "block_math", content: raw.slice(2, -2).trim() });
    } else {
      segments.push({ type: "inline_math", content: raw.slice(1, -1).trim() });
    }
    lastIndex = match.index + raw.length;
    match = regex.exec(input);
  }

  if (lastIndex < input.length) {
    segments.push({ type: "text", content: input.slice(lastIndex) });
  }
  return segments;
}

export function containsMathNotation(input: string): boolean {
  return splitMathSegments(input).some((seg) => seg.type !== "text");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const SYMBOL_MAP: Record<string, string> = {
  "\\times": "×",
  "\\div": "÷",
  "\\pm": "±",
  "\\mp": "∓",
  "\\cdot": "·",
  "\\le": "≤",
  "\\leq": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\neq": "≠",
  "\\ne": "≠",
  "\\approx": "≈",
  "\\equiv": "≡",
  "\\sim": "∼",
  "\\propto": "∝",
  "\\infty": "∞",
  "\\pi": "π",
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\delta": "δ",
  "\\Delta": "Δ",
  "\\theta": "θ",
  "\\lambda": "λ",
  "\\mu": "μ",
  "\\sigma": "σ",
  "\\Sigma": "Σ",
  "\\omega": "ω",
  "\\Omega": "Ω",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\int": "∫",
  "\\rightarrow": "→",
  "\\to": "→",
  "\\leftarrow": "←",
  "\\Rightarrow": "⇒",
  "\\Leftrightarrow": "⇔",
  "\\rightleftharpoons": "⇌",
  "\\degree": "°",
  "\\circ": "∘",
  "\\angle": "∠",
  "\\triangle": "△",
  "\\perp": "⊥",
  "\\parallel": "∥",
  "\\in": "∈",
  "\\notin": "∉",
  "\\subset": "⊂",
  "\\cup": "∪",
  "\\cap": "∩",
  "\\%": "%",
  "\\,": " ",
  "\\;": " ",
  "\\quad": "  ",
};

/**
 * Extracts balanced {...} argument starting at index `pos`.
 */
function readBraceGroup(src: string, pos: number): { value: string; nextPos: number } | null {
  while (pos < src.length && src[pos] === " ") pos += 1;
  if (src[pos] !== "{") return null;
  let depth = 0;
  let i = pos;
  for (; i < src.length; i += 1) {
    if (src[i] === "{" && src[i - 1] !== "\\") depth += 1;
    else if (src[i] === "}" && src[i - 1] !== "\\") {
      depth -= 1;
      if (depth === 0) {
        return { value: src.slice(pos + 1, i), nextPos: i + 1 };
      }
    }
  }
  return { value: src.slice(pos + 1), nextPos: src.length };
}

function readSingleToken(src: string, pos: number): { value: string; nextPos: number } {
  while (pos < src.length && src[pos] === " ") pos += 1;
  if (pos >= src.length) return { value: "", nextPos: pos };
  if (src[pos] === "{") {
    const group = readBraceGroup(src, pos);
    if (group) return group;
  }
  if (src[pos] === "\\") {
    const m = src.slice(pos).match(/^\\[a-zA-Z]+|^\\./);
    if (m) return { value: m[0], nextPos: pos + m[0].length };
  }
  return { value: src[pos], nextPos: pos + 1 };
}

function renderInnerMathML(expr: string): string {
  const atoms: string[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (ch === " " || ch === "\t" || ch === "\n") {
      i += 1;
      continue;
    }

    // \frac{num}{den}
    if (expr.startsWith("\\frac", i) && !/[a-zA-Z]/.test(expr[i + 5] ?? "")) {
      const num = readBraceGroup(expr, i + 5);
      if (num) {
        const den = readBraceGroup(expr, num.nextPos);
        if (den) {
          atoms.push(
            `<mfrac><mrow>${renderInnerMathML(num.value)}</mrow><mrow>${renderInnerMathML(den.value)}</mrow></mfrac>`
          );
          i = den.nextPos;
          continue;
        }
      }
    }

    // \sqrt[n]{x} or \sqrt{x}
    if (expr.startsWith("\\sqrt", i) && !/[a-zA-Z]/.test(expr[i + 5] ?? "")) {
      let cursor = i + 5;
      let rootIdx: string | null = null;
      if (expr[cursor] === "[") {
        const closeBracket = expr.indexOf("]", cursor);
        if (closeBracket !== -1) {
          rootIdx = expr.slice(cursor + 1, closeBracket);
          cursor = closeBracket + 1;
        }
      }
      const body = readBraceGroup(expr, cursor);
      if (body) {
        if (rootIdx) {
          atoms.push(
            `<mroot><mrow>${renderInnerMathML(body.value)}</mrow><mrow>${renderInnerMathML(rootIdx)}</mrow></mroot>`
          );
        } else {
          atoms.push(`<msqrt><mrow>${renderInnerMathML(body.value)}</mrow></msqrt>`);
        }
        i = body.nextPos;
        continue;
      }
    }

    // \text{...} or \mathrm{...}
    if (
      (expr.startsWith("\\text", i) && !/[a-zA-Z]/.test(expr[i + 5] ?? "")) ||
      (expr.startsWith("\\mathrm", i) && !/[a-zA-Z]/.test(expr[i + 7] ?? ""))
    ) {
      const cmdLen = expr.startsWith("\\mathrm", i) ? 7 : 5;
      const body = readBraceGroup(expr, i + cmdLen);
      if (body) {
        atoms.push(`<mtext>${escapeHtml(body.value)}</mtext>`);
        i = body.nextPos;
        continue;
      }
    }

    // Superscript ^ or Subscript _ attached to previous atom
    if ((ch === "^" || ch === "_") && atoms.length > 0) {
      const base = atoms.pop()!;
      const firstKind = ch;
      const firstArg = readSingleToken(expr, i + 1);
      i = firstArg.nextPos;

      // Check if immediately followed by the complementary script (e.g., x_1^2 or C_{12}^+)
      let nextPos = i;
      while (nextPos < expr.length && expr[nextPos] === " ") nextPos += 1;
      const secondCh = expr[nextPos];
      if ((firstKind === "^" && secondCh === "_") || (firstKind === "_" && secondCh === "^")) {
        const secondArg = readSingleToken(expr, nextPos + 1);
        i = secondArg.nextPos;
        const subVal = firstKind === "_" ? firstArg.value : secondArg.value;
        const supVal = firstKind === "^" ? firstArg.value : secondArg.value;
        atoms.push(
          `<msubsup>${base}<mrow>${renderInnerMathML(subVal)}</mrow><mrow>${renderInnerMathML(supVal)}</mrow></msubsup>`
        );
      } else if (firstKind === "^") {
        atoms.push(`<msup>${base}<mrow>${renderInnerMathML(firstArg.value)}</mrow></msup>`);
      } else {
        atoms.push(`<msub>${base}<mrow>${renderInnerMathML(firstArg.value)}</mrow></msub>`);
      }
      continue;
    }

    // Named LaTeX command
    if (ch === "\\") {
      const m = expr.slice(i).match(/^\\[a-zA-Z]+|^\\./);
      if (m) {
        const cmd = m[0];
        if (cmd === "\\left" || cmd === "\\right") {
          i += cmd.length;
          continue;
        }
        const mapped = SYMBOL_MAP[cmd];
        if (mapped) {
          const isOperator = /[×÷±∓·≤≥≠≈≡∼∝→←⇒⇔⇌∑∏∫∪∩∈∉⊂⊥∥]/.test(mapped);
          atoms.push(isOperator ? `<mo>${escapeHtml(mapped)}</mo>` : `<mi>${escapeHtml(mapped)}</mi>`);
        } else {
          atoms.push(`<mi>${escapeHtml(cmd.slice(1))}</mi>`);
        }
        i += cmd.length;
        continue;
      }
    }

    // Braced group
    if (ch === "{") {
      const group = readBraceGroup(expr, i);
      if (group) {
        atoms.push(`<mrow>${renderInnerMathML(group.value)}</mrow>`);
        i = group.nextPos;
        continue;
      }
    }

    // Number literal
    if (/[0-9]/.test(ch)) {
      const numMatch = expr.slice(i).match(/^[0-9]+(?:\.[0-9]+)?/);
      const num = numMatch ? numMatch[0] : ch;
      atoms.push(`<mn>${escapeHtml(num)}</mn>`);
      i += num.length;
      continue;
    }

    // Operators & punctuation
    if (/[+\-*/=<>(),|:;!?[\]%]/.test(ch)) {
      const displayOp = ch === "-" ? "−" : ch;
      atoms.push(`<mo>${escapeHtml(displayOp)}</mo>`);
      i += 1;
      continue;
    }

    // Identifier (Latin letter or Hangul)
    if (/[a-zA-Z]/.test(ch)) {
      atoms.push(`<mi>${escapeHtml(ch)}</mi>`);
      i += 1;
      continue;
    }

    // Fallback plain text character
    atoms.push(`<mtext>${escapeHtml(ch)}</mtext>`);
    i += 1;
  }

  return atoms.join("");
}

/**
 * Converts a LaTeX expression into safe native MathML markup.
 */
export function latexToMathML(latex: string, displayMode = false): string {
  const inner = renderInnerMathML(latex.trim());
  const displayAttr = displayMode ? ' display="block"' : "";
  return `<math xmlns="http://www.w3.org/1998/Math/MathML"${displayAttr}><mrow>${inner}</mrow></math>`;
}
