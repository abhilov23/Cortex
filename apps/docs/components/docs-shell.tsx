"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DOC_NAV } from "../lib/docs-nav";

const FLAT_PAGES = DOC_NAV.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label })),
);

export type DocStatus = "available" | "experimental" | "planned";

export function StatusBadge({ status }: { status: DocStatus }) {
  const label =
    status === "available"
      ? "Available"
      : status === "experimental"
        ? "Experimental"
        : "Planned";
  return <span className={`status-badge status-badge--${status}`}>{label}</span>;
}

export function DocsShell({
  title,
  lead,
  status,
  children,
}: {
  title: string;
  lead: string;
  status?: DocStatus;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const currentIndex = FLAT_PAGES.findIndex((item) => item.href === pathname);
  const current = currentIndex >= 0 ? FLAT_PAGES[currentIndex] : undefined;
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
          {current ? (
            <nav className="docs-breadcrumbs" aria-label="Breadcrumb">
              <Link href="/">Docs</Link>
              <span aria-hidden="true">/</span>
              <span>{current.group}</span>
              <span aria-hidden="true">/</span>
              <span className="docs-breadcrumb-current">{current.title}</span>
            </nav>
          ) : null}
          <div className="docs-title-row">
            <h1 className="docs-title">{title}</h1>
            {status ? <StatusBadge status={status} /> : null}
          </div>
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
