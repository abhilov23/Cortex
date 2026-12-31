"use client";

import type { ReactNode } from "react";

const KEYWORDS = new Set([
  "import",
  "from",
  "export",
  "const",
  "let",
  "var",
  "await",
  "async",
  "return",
  "new",
  "class",
  "interface",
  "type",
  "extends",
  "implements",
  "readonly",
  "private",
  "public",
  "function",
  "if",
  "else",
  "for",
  "of",
  "true",
  "false",
  "null",
  "undefined",
  "string",
  "number",
  "boolean",
  "void",
  "unknown",
  "Promise",
  "Record",
  "Partial",
  "Date",
]);

const TOKEN_RE =
  /(\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;

function renderLine(line: string, lineIndex: number): ReactNode {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${lineIndex}-${match.index}`;

    if (token.startsWith("//")) {
      parts.push(
        <span key={key} className="tok-com">
          {token}
        </span>,
      );
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith("`")
    ) {
      parts.push(
        <span key={key} className="tok-str">
          {token}
        </span>,
      );
    } else if (/^\d/.test(token)) {
      parts.push(
        <span key={key} className="tok-num">
          {token}
        </span>,
      );
    } else if (KEYWORDS.has(token)) {
      parts.push(
        <span key={key} className="tok-kw">
          {token}
        </span>,
      );
    } else if (/^[A-Z]/.test(token)) {
      parts.push(
        <span key={key} className="tok-type">
          {token}
        </span>,
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

export function HighlightedCode({ code }: { code: string }) {
  const lines = code.split("\n");
  return (
    <pre className="code-pre">
      <code>
        {lines.map((line, index) => (
          <span key={index} className="code-line">
            <span className="code-ln" aria-hidden="true">
              {index + 1}
            </span>
            <span className="code-txt">{renderLine(line, index)}</span>
          </span>
        ))}
      </code>
    </pre>
  );
}
