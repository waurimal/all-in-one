"use client";

import { useMemo } from "react";
import { latexToMathML, splitMathSegments } from "@/lib/math/latexToHtml";

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders Korean text mixed with inline ($...$) and block ($$...$$) LaTeX notation
 * using native HTML5 MathML for crisp, accessible mathematical typography without heavy bundles.
 */
export default function MathText({ text, className = "" }: MathTextProps) {
  const segments = useMemo(() => splitMathSegments(text), [text]);

  if (!text) return null;

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === "text") {
          return <span key={idx}>{seg.content}</span>;
        }
        if (seg.type === "block_math") {
          return (
            <span
              key={idx}
              className="my-1.5 block overflow-x-auto rounded-lg bg-slate-50 px-3 py-1.5 text-center font-serif text-base text-slate-900"
              dangerouslySetInnerHTML={{ __html: latexToMathML(seg.content, true) }}
            />
          );
        }
        return (
          <span
            key={idx}
            className="mx-0.5 inline-block rounded bg-indigo-50/70 px-1 py-0.2 align-baseline font-serif text-[1.05em] text-indigo-950"
            dangerouslySetInnerHTML={{ __html: latexToMathML(seg.content, false) }}
          />
        );
      })}
    </span>
  );
}
