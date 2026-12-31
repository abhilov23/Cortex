"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { DOC_NAV, SEARCH_INDEX } from "../lib/docs-nav";
import { ThemeToggle } from "./theme-toggle";

function BrandMark() {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      aria-hidden="true"
    >
      <path d="M5 9L9 5H19V15L15 19H5V9Z" />
      <path d="M9 12H15" />
      <path d="M12 9V15" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.5 16.5" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7H20" />
      <path d="M4 12H20" />
      <path d="M4 17H20" />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => {
          if (prev) setQuery("");
          return !prev;
        });
      } else if (event.key === "Escape") {
        setSearchOpen(false);
        setQuery("");
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  const results = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return SEARCH_INDEX.slice(0, 8);
    }
    return SEARCH_INDEX.filter((entry) => {
      const haystack =
        `${entry.title} ${entry.section} ${entry.keywords} ${entry.excerpt}`.toLowerCase();
      return haystack.includes(trimmed);
    });
  }, [query]);

  return (
    <>
      <header className="site-header">
        <div className="container site-header-inner">
          <Link href="/" className="brand-link" aria-label="Cortex home">
            <BrandMark />
            <span>Cortex</span>
          </Link>

          <button
            type="button"
            className="search-trigger"
            onClick={() => setSearchOpen(true)}
            aria-label="Search documentation"
          >
            <span className="search-trigger-left">
              <SearchIcon />
              <span className="search-trigger-text">
                Search docs, types, and guides
              </span>
            </span>
            <kbd className="kbd">Ctrl&nbsp;K</kbd>
          </button>

          <nav className="header-nav" aria-label="Primary">
            <Link
              href="/docs/quickstart"
              className="header-nav-link"
              aria-current={
                pathname === "/docs/quickstart" ? "page" : undefined
              }
            >
              Quickstart
            </Link>
            <Link
              href="/docs/architecture"
              className="header-nav-link"
              aria-current={
                pathname === "/docs/architecture" ? "page" : undefined
              }
            >
              Architecture
            </Link>
            <Link
              href="/docs/api"
              className="header-nav-link"
              aria-current={pathname === "/docs/api" ? "page" : undefined}
            >
              API
            </Link>
            <Link
              href="/docs/playground"
              className="header-nav-link"
              aria-current={
                pathname === "/docs/playground" ? "page" : undefined
              }
            >
              Playground
            </Link>
            <Link
              href="/docs/playground#studio"
              className="header-nav-link"
            >
              Studio
            </Link>
          </nav>

          <div className="header-actions">
            <ThemeToggle />
            <Link
              href="/docs/quickstart"
              className="key key--primary key--sm"
            >
              Get started
            </Link>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuIcon />
            </button>
          </div>
        </div>
      </header>

      {searchOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={closeSearch}
        >
          <div
            className="search-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Search Cortex documentation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="search-dialog-head">
              <SearchIcon />
              <input
                ref={inputRef}
                type="search"
                className="search-dialog-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search API symbols, concepts, or guides..."
                aria-label="Search query"
              />
              <button
                type="button"
                className="cmd-copy-btn"
                onClick={closeSearch}
              >
                Esc
              </button>
            </div>
            <div className="search-dialog-results">
              {results.length === 0 ? (
                <p className="search-empty">
                  No documentation entries match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                results.map((entry) => (
                  <Link
                    key={entry.href}
                    href={entry.href}
                    className="search-result"
                    onClick={closeSearch}
                  >
                    <span className="search-result-top">
                      <span className="search-result-title">{entry.title}</span>
                      <span className="search-result-section">
                        {entry.section}
                      </span>
                    </span>
                    <span className="search-result-excerpt">
                      {entry.excerpt}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {drawerOpen ? (
        <div
          className="mobile-drawer"
          role="presentation"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="mobile-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Documentation navigation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="code-block-header">
              <span>Navigation</span>
              <button
                type="button"
                className="cmd-copy-btn"
                onClick={() => setDrawerOpen(false)}
              >
                Close
              </button>
            </div>
            {DOC_NAV.map((group) => (
              <div key={group.label} className="sidebar-group">
                <span className="sidebar-label">{group.label}</span>
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="sidebar-link"
                    aria-current={pathname === item.href ? "page" : undefined}
                    onClick={() => setDrawerOpen(false)}
                  >
                    {item.title}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
