"use client";

import { useState } from "react";

export function CommandChip({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="cmd-chip cut--sm">
      <code>$ {command}</code>
      <button
        type="button"
        className="cmd-copy-btn"
        onClick={() => void handleCopy()}
        aria-label="Copy install command"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
