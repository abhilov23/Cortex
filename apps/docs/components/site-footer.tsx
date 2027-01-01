import Link from "next/link";
import { DitherWordmark } from "./dither-art";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand-col">
            <Link href="/" className="brand-link">
              <span className="brand-mark" aria-hidden="true">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="square"
                >
                  <path d="M5 9L9 5H19V15L15 19H5V9Z" />
                  <path d="M9 12H15" />
                  <path d="M12 9V15" />
                </svg>
              </span>
              <span>cortex</span>
            </Link>
            <p className="footer-tagline">
              Observable memory and context infrastructure for TypeScript AI
              agents. Local-first, open-source, MIT licensed.
            </p>
          </div>

          <div className="footer-cols">
            <div className="footer-col">
              <span className="footer-col-title">Documentation</span>
              <Link href="/docs/quickstart">Quickstart</Link>
              <Link href="/docs/architecture">Architecture</Link>
              <Link href="/docs/concepts">Concepts</Link>
              <Link href="/docs/api">API Reference</Link>
            </div>
            <div className="footer-col">
              <span className="footer-col-title">Tooling</span>
              <Link href="/docs/playground#studio">Cortex Studio</Link>
              <Link href="/docs/playground">Cortex Portal</Link>
              <Link href="/docs/mcp">MCP Server</Link>
              <Link href="/docs/guides/custom-former">Custom Adapters</Link>
            </div>
            <div className="footer-col">
              <span className="footer-col-title">Adapters</span>
              <Link href="/docs/mcp#adapters">Supermemory &amp; Mem0</Link>
              <Link href="/docs/api#memory-package">SQLite &amp; Postgres</Link>
              <Link href="/docs/mcp#middleware">Turn Middleware</Link>
              <Link href="/docs/mcp#middleware">Trace Sinks</Link>
            </div>
            <div className="footer-col">
              <span className="footer-col-title">Project</span>
              <a
                href="https://github.com/abhilov23/Cortex"
                target="_blank"
                rel="noreferrer"
              >
                GitHub ↗
              </a>
              <a
                href="https://github.com/abhilov23/Cortex/blob/main/LICENSE"
                target="_blank"
                rel="noreferrer"
              >
                MIT License ↗
              </a>
              <a
                href="https://github.com/abhilov23/Cortex/actions"
                target="_blank"
                rel="noreferrer"
              >
                CI Checks ↗
              </a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 Cortex · MIT License · Local-first &amp; open-source</span>
          <span className="footer-status">
            <span className="footer-status-dot" aria-hidden="true" />
            All runtime packages zero external deps in @abhilov/cortex-core
          </span>
        </div>

        <div className="footer-wordmark-wrap">
          <DitherWordmark />
        </div>
      </div>
    </footer>
  );
}
