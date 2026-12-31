"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DOC_NAV } from "../lib/docs-nav";

const FLAT_PAGES = DOC_NAV.flatMap((group) => group.items);

export function DocsShell({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const currentIndex = FLAT_PAGES.findIndex((item) => item.href === pathname);
  const prev = currentIndex > 0 ? FLAT_PAGES[currentIndex - 1] : undefined;
  const next =
    currentIndex >= 0 && currentIndex < FLAT_PAGES.length - 1
      ? FLAT_PAGES[currentIndex + 1]
      : undefined;

  return (
    <div className="container docs-layout">
      <aside className="docs-sidebar" aria-label="Documentation sections">
        {DOC_NAV.map((group) => (
          <div key={group.label} className="sidebar-group">
            <span className="sidebar-label">{group.label}</span>
            {group.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="sidebar-link"
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {item.title}
              </Link>
            ))}
          </div>
        ))}
      </aside>

      <article className="docs-article">
        <header className="docs-header">
          <h1 className="docs-title">{title}</h1>
          <p className="docs-lead">{lead}</p>
        </header>

        {children}

        <nav className="docs-pager" aria-label="Page navigation">
          {prev ? (
            <Link href={prev.href} className="pager-link">
              <span className="pager-dir">Previous</span>
              <span className="pager-title">{prev.title}</span>
            </Link>
          ) : null}
          {next ? (
            <Link href={next.href} className="pager-link pager-link--next">
              <span className="pager-dir">Next</span>
              <span className="pager-title">{next.title}</span>
            </Link>
          ) : null}
        </nav>
      </article>
    </div>
  );
}
