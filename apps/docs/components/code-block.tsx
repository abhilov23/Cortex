"use client";

import { useState } from "react";
import { HighlightedCode } from "./highlighted-code";

export function CodeBlock({
  filename,
  code,
}: {
  filename: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span className="graphite-filename">{filename}</span>
        <button
          type="button"
          className="code-copy-btn"
          onClick={() => void handleCopy()}
          aria-label={`Copy code from ${filename}`}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <HighlightedCode code={code} />
    </div>
  );
}
