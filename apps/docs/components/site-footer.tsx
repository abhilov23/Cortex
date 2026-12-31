import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-mast">Cortex</div>
        <div className="footer-row">
          <nav className="footer-links" aria-label="Footer">
            <Link href="/docs/quickstart">Quickstart</Link>
            <Link href="/docs/architecture">Architecture</Link>
            <Link href="/docs/concepts">Concepts</Link>
            <Link href="/docs/api">API Reference</Link>
            <Link href="/docs/guides/custom-former">Custom Adapters</Link>
            <Link href="/docs/playground">Playground</Link>
          </nav>
          <span>Open-source TypeScript memory runtime</span>
        </div>
      </div>
    </footer>
  );
}
