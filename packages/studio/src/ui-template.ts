export function renderStudioHtml(): string {
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none'%3E%3Cpath d='M4 8.5L8.5 4H20V15.5L15.5 20H4V8.5Z' fill='%230b1b41' stroke='%230562ef' stroke-width='2.2'/%3E%3Cpath d='M8.5 12H15.5M12 8.5V15.5' stroke='%236fa8ff' stroke-width='2.2' stroke-linecap='square'/%3E%3C/svg%3E" />
<title>Cortex Studio — Local Memory &amp; Context DevTools</title>
<style>
  :root {
    --bg: #050b1a;
    --bg-grid: rgba(111, 168, 255, 0.085);
    --bg-rail: #081229;
    --bg-topbar: rgba(8, 18, 41, 0.94);
    --bg-panel: #0b1938;
    --bg-panel-deep: #07122a;
    --bg-elev: #0f224b;
    --bg-code: #040916;
    --bg-hover: rgba(111, 168, 255, 0.085);
    --border: rgba(111, 168, 255, 0.18);
    --border-strong: rgba(111, 168, 255, 0.34);
    --text: #f1f7ff;
    --text-muted: #b8cae4;
    --text-dim: #7f97ba;
    --accent: #0562ef;
    --accent-2: #6fa8ff;
    --accent-soft: rgba(5, 98, 239, 0.22);
    --accent-text: #8ab8ff;
    --pin: #fbc499;
    --green: #72e6b1;
    --green-soft: rgba(34, 197, 94, 0.14);
    --amber: #fbc499;
    --amber-soft: rgba(245, 139, 75, 0.15);
    --red: #ff8b8b;
    --red-soft: rgba(239, 68, 68, 0.15);
    --cyan: #5eead4;
    --cyan-soft: rgba(6, 182, 212, 0.14);
    --purple: #c4b5fd;
    --purple-soft: rgba(167, 139, 250, 0.14);
    --shadow-card: 0 1px 0 rgba(241, 247, 255, 0.04) inset, 0 12px 30px -20px rgba(2, 6, 18, 0.85);
    --font-sans: "IBM Plex Sans", "Segoe UI", ui-sans-serif, system-ui, -apple-system, sans-serif;
    --font-mono: "JetBrains Mono", "Cascadia Code", "SFMono-Regular", ui-monospace, Consolas, monospace;
    --radius: 4px;
    --radius-sm: 3px;
  }

  [data-theme="light"] {
    --bg: #f3f7fc;
    --bg-grid: rgba(5, 98, 239, 0.065);
    --bg-rail: #ffffff;
    --bg-topbar: rgba(255, 255, 255, 0.94);
    --bg-panel: #ffffff;
    --bg-panel-deep: #f6f9fe;
    --bg-elev: #ebf1fa;
    --bg-code: #0b1b41;
    --bg-hover: rgba(5, 98, 239, 0.055);
    --border: #d5deec;
    --border-strong: #b4c4dd;
    --text: #091120;
    --text-muted: #2f3b4f;
    --text-dim: #546277;
    --accent: #0562ef;
    --accent-2: #3b82f6;
    --accent-soft: rgba(5, 98, 239, 0.1);
    --accent-text: #0552c7;
    --pin: #d97706;
    --green: #047857;
    --green-soft: rgba(4, 120, 87, 0.1);
    --amber: #b45309;
    --amber-soft: rgba(180, 83, 9, 0.11);
    --red: #b91c1c;
    --red-soft: rgba(185, 28, 28, 0.1);
    --cyan: #0e7490;
    --cyan-soft: rgba(14, 116, 144, 0.1);
    --purple: #6d28d9;
    --purple-soft: rgba(109, 40, 217, 0.1);
    --shadow-card: 0 1px 2px rgba(9, 17, 32, 0.04), 0 10px 24px -18px rgba(11, 27, 65, 0.18);
  }

  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    height: 100%;
    background-color: var(--bg);
    background-image: radial-gradient(var(--bg-grid) 1px, transparent 1px);
    background-size: 20px 20px;
    color: var(--text);
    font-family: var(--font-sans);
    font-size: 13px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
  }

  button, input, select, textarea {
    font-family: inherit;
    font-size: 12.5px;
    color: var(--text);
  }

  ::-webkit-scrollbar { width: 8px; height: 8px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 4px; }
  ::-webkit-scrollbar-thumb:hover { background: var(--text-dim); }

  .app {
    display: grid;
    grid-template-rows: 52px minmax(0, 1fr);
    grid-template-columns: 218px minmax(0, 1fr);
    height: 100vh;
    overflow: hidden;
  }

  /* ---------- Topbar ---------- */
  .topbar {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 16px;
    background: var(--bg-topbar);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--border);
    z-index: 20;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    font-weight: 650;
    font-size: 13.5px;
    letter-spacing: -0.015em;
    white-space: nowrap;
  }

  .brand-mark {
    width: 26px;
    height: 26px;
    display: grid;
    place-items: center;
    color: var(--accent-2);
  }

  .brand-sub {
    color: var(--text-dim);
    font-weight: 500;
    font-size: 12px;
    margin-left: -2px;
  }

  .pill-local {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.06em;
    padding: 3px 8px;
    border-radius: var(--radius-sm);
    background: var(--green-soft);
    color: var(--green);
    border: 1px solid color-mix(in srgb, var(--green) 36%, transparent);
  }

  .live-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: var(--green);
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--green) 55%, transparent);
    animation: livePulse 2.4s ease-out infinite;
  }

  .pill-local.offline {
    background: var(--amber-soft);
    color: var(--amber);
    border-color: color-mix(in srgb, var(--amber) 36%, transparent);
  }
  .pill-local.offline .live-dot {
    background: var(--amber);
    animation: none;
  }

  @keyframes livePulse {
    0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--green) 55%, transparent); }
    70% { box-shadow: 0 0 0 6px transparent; }
    100% { box-shadow: 0 0 0 0 transparent; }
  }

  @media (prefers-reduced-motion: reduce) {
    .live-dot { animation: none; }
  }

  .scope-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    flex: 1;
    max-width: 470px;
    margin: 0 8px;
  }

  .scope-bar label {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--text-dim);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .scope-bar input {
    width: 100%;
    min-width: 72px;
    padding: 3px 6px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    font-family: var(--font-mono);
    font-size: 11.5px;
    outline: none;
  }
  .scope-bar input:hover { border-color: var(--border); }
  .scope-bar input:focus { border-color: var(--accent-2); background: var(--bg-panel); }

  .scope-sep {
    width: 1px;
    height: 16px;
    background: var(--border);
    flex-shrink: 0;
  }

  .topbar-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  /* ---------- Sidebar Rail ---------- */
  .rail {
    background: var(--bg-rail);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    padding: 12px 10px;
    gap: 2px;
    overflow-y: auto;
  }

  .rail-label {
    font-family: var(--font-mono);
    font-size: 9.5px;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: var(--text-dim);
    padding: 10px 8px 4px;
  }

  .nav-btn {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    text-align: left;
    padding: 7px 10px;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    font-weight: 500;
    transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
  }

  .nav-left {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .nav-icon {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    opacity: 0.78;
  }

  .nav-btn:hover { background: var(--bg-hover); color: var(--text); }
  .nav-btn:hover .nav-icon { opacity: 1; }
  .nav-btn.active {
    background: var(--accent-soft);
    border-color: color-mix(in srgb, var(--accent-2) 42%, transparent);
    color: var(--text);
  }
  .nav-btn.active::before {
    content: "";
    position: absolute;
    left: -10px;
    top: 6px;
    bottom: 6px;
    width: 2.5px;
    background: var(--accent-2);
    border-radius: 0 2px 2px 0;
  }
  .nav-btn.active .nav-icon { color: var(--accent-2); opacity: 1; }

  .nav-kbd {
    font-family: var(--font-mono);
    font-size: 9.5px;
    color: var(--text-dim);
    border: 1px solid var(--border);
    padding: 0 4px;
    border-radius: 2px;
    background: var(--bg-panel-deep);
  }

  .rail-foot {
    margin-top: auto;
    padding: 12px 9px 4px;
    border-top: 1px solid var(--border);
    font-size: 11px;
    color: var(--text-dim);
    line-height: 1.45;
  }

  .rail-paths {
    margin-top: 6px;
    padding: 6px 7px;
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--text-muted);
    white-space: pre-line;
    word-break: break-all;
  }

  /* ---------- Main Stage ---------- */
  .main {
    overflow-y: auto;
    padding: 18px 22px 32px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .view { display: none; flex-direction: column; gap: 14px; min-height: 0; }
  .view.active { display: flex; }

  .page-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--border);
  }

  .page-kicker {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--pin);
    margin-bottom: 2px;
  }

  .page-head h1 {
    margin: 0;
    font-size: 18px;
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .page-head p {
    margin: 3px 0 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  /* ---------- Buttons & Inputs ---------- */
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 11px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg-elev);
    color: var(--text);
    cursor: pointer;
    font-weight: 500;
    white-space: nowrap;
    transition: border-color 120ms ease, background-color 120ms ease, transform 80ms ease;
  }
  .btn:hover { background: var(--bg-hover); border-color: var(--accent-2); }
  .btn:active { transform: translateY(1px); }
  .btn.active {
    background: var(--accent-soft);
    border-color: var(--accent-2);
    color: var(--accent-text);
  }
  .btn.primary {
    background: var(--accent);
    border-color: color-mix(in srgb, var(--accent-2) 55%, var(--accent));
    color: #ffffff;
    box-shadow: 0 1px 0 rgba(255,255,255,0.2) inset;
  }
  .btn.primary:hover { filter: brightness(1.09); border-color: var(--accent-2); }
  .btn.danger {
    background: var(--red-soft);
    border-color: color-mix(in srgb, var(--red) 42%, transparent);
    color: var(--red);
  }
  .btn.sm { padding: 4px 8px; font-size: 11.5px; }

  .input, .select, .textarea {
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 6px 9px;
    outline: none;
    transition: border-color 120ms ease, box-shadow 120ms ease;
  }
  .input:focus, .select:focus, .textarea:focus {
    border-color: var(--accent-2);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-2) 18%, transparent);
  }
  .textarea {
    width: 100%;
    resize: vertical;
    min-height: 68px;
    font-family: var(--font-mono);
    font-size: 12px;
  }

  /* ---------- Cards & Blueprint Corner Pins ---------- */
  .card {
    position: relative;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 14px 16px;
    box-shadow: var(--shadow-card);
  }

  .card-bp::before,
  .card-bp::after {
    content: "";
    position: absolute;
    width: 7px;
    height: 7px;
    pointer-events: none;
  }
  .card-bp::before {
    top: -1px;
    left: -1px;
    border-top: 2px solid var(--accent-2);
    border-left: 2px solid var(--accent-2);
  }
  .card-bp::after {
    bottom: -1px;
    right: -1px;
    border-bottom: 2px solid var(--accent-2);
    border-right: 2px solid var(--accent-2);
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 12px;
  }

  .card-title {
    font-size: 12.5px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--text);
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .card-dot {
    width: 6px;
    height: 6px;
    transform: rotate(45deg);
    background: var(--pin);
    flex-shrink: 0;
  }

  /* ---------- KPI Tiles ---------- */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(156px, 1fr));
    gap: 10px;
  }

  .kpi {
    position: relative;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-top: 2px solid var(--kpi-accent, var(--accent-2));
    border-radius: var(--radius);
    padding: 12px 14px;
    box-shadow: var(--shadow-card);
  }

  .kpi-label {
    font-family: var(--font-mono);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
  }

  .kpi-value {
    margin-top: 5px;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 21px;
    font-weight: 600;
    letter-spacing: -0.025em;
  }

  .kpi-sub {
    margin-top: 3px;
    font-size: 11px;
    color: var(--text-muted);
  }

  /* ---------- Layouts ---------- */
  .grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .grid-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }

  .split-explorer {
    display: grid;
    grid-template-columns: minmax(0, 1.32fr) minmax(350px, 0.98fr);
    gap: 12px;
    align-items: start;
  }

  .split-requests {
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    gap: 12px;
    align-items: start;
  }

  .toolbar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  /* ---------- Tables ---------- */
  .table-wrap {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-panel);
    box-shadow: var(--shadow-card);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }

  th {
    text-align: left;
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
    padding: 9px 11px;
    border-bottom: 1px solid var(--border-strong);
    background: var(--bg-panel-deep);
    white-space: nowrap;
  }

  td {
    padding: 8px 11px;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
    font-variant-numeric: tabular-nums;
  }

  tr:last-child td { border-bottom: none; }
  tbody tr.clickable { cursor: pointer; transition: background-color 100ms ease; }
  tbody tr.clickable:hover { background: var(--bg-hover); }
  tbody tr.selected {
    background: var(--accent-soft);
    box-shadow: inset 3px 0 0 var(--accent-2);
  }

  .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
  .muted { color: var(--text-muted); }
  .dim { color: var(--text-dim); }
  .small { font-size: 11px; }

  /* ---------- Badges ---------- */
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.03em;
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
    white-space: nowrap;
  }
  .b-blue { background: var(--accent-soft); color: var(--accent-text); border-color: color-mix(in srgb, var(--accent-2) 34%, transparent); }
  .b-green { background: var(--green-soft); color: var(--green); border-color: color-mix(in srgb, var(--green) 34%, transparent); }
  .b-amber { background: var(--amber-soft); color: var(--amber); border-color: color-mix(in srgb, var(--amber) 36%, transparent); }
  .b-red { background: var(--red-soft); color: var(--red); border-color: color-mix(in srgb, var(--red) 38%, transparent); }
  .b-cyan { background: var(--cyan-soft); color: var(--cyan); border-color: color-mix(in srgb, var(--cyan) 34%, transparent); }
  .b-purple { background: var(--purple-soft); color: var(--purple); border-color: color-mix(in srgb, var(--purple) 34%, transparent); }
  .b-gray { background: var(--bg-elev); color: var(--text-muted); border-color: var(--border); }

  .chip-btn {
    cursor: pointer;
    transition: border-color 120ms ease, background-color 120ms ease;
  }
  .chip-btn:hover { border-color: var(--accent-2); color: var(--text); }

  /* ---------- Tabs ---------- */
  .tabs {
    display: flex;
    gap: 4px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 12px;
  }

  .tab {
    padding: 7px 12px;
    border: none;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    font-weight: 500;
    font-size: 12px;
  }
  .tab:hover { color: var(--text); }
  .tab.active {
    color: var(--accent-text);
    border-bottom-color: var(--accent-2);
  }

  /* ---------- Charts & Bars ---------- */
  .dist-layout {
    display: grid;
    grid-template-columns: 112px minmax(0, 1fr);
    gap: 16px;
    align-items: center;
  }

  .ring-wrap {
    position: relative;
    width: 108px;
    height: 108px;
    display: grid;
    place-items: center;
  }
  .ring-wrap svg { transform: rotate(-90deg); }
  .ring-center {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.1;
  }
  .ring-num {
    font-family: var(--font-mono);
    font-size: 19px;
    font-weight: 650;
  }
  .ring-sub {
    font-family: var(--font-mono);
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
  }

  .score-row {
    display: grid;
    grid-template-columns: 104px minmax(0, 1fr) 48px;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    margin: 5px 0;
  }

  .bar-track {
    height: 7px;
    border-radius: 2px;
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    border-radius: 1px;
    background: var(--accent-2);
    transition: width 260ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .bar-fill.green { background: var(--green); }
  .bar-fill.amber { background: var(--amber); }
  .bar-fill.cyan { background: var(--cyan); }
  .bar-fill.purple { background: var(--purple); }
  .bar-fill.red { background: var(--red); }

  /* Stacked Signal Mix Bar */
  .mix-track {
    height: 10px;
    border-radius: 2px;
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    overflow: hidden;
    display: flex;
    margin: 6px 0 8px;
  }
  .mix-seg { height: 100%; display: block; }
  .mix-sem { background: #3b82f6; }
  .mix-lex { background: #06b6d4; }
  .mix-imp { background: #fbc499; }
  .mix-rec { background: #72e6b1; }
  .mix-conf { background: #a78bfa; }

  .mix-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--text-dim);
    margin-bottom: 6px;
  }
  .mix-legend span { display: inline-flex; align-items: center; gap: 4px; }
  .mix-swatch { width: 7px; height: 7px; border-radius: 1px; display: inline-block; }

  /* ---------- Waterfall Span Timeline ---------- */
  .waterfall {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 12px;
    padding: 12px;
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }

  .wf-header {
    display: grid;
    grid-template-columns: 164px minmax(0, 1fr) 68px;
    gap: 10px;
    font-family: var(--font-mono);
    font-size: 9.5px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
    padding-bottom: 6px;
    border-bottom: 1px solid var(--border);
  }

  .wf-row {
    display: grid;
    grid-template-columns: 164px minmax(0, 1fr) 68px;
    gap: 10px;
    align-items: center;
    padding: 5px 6px;
    border-radius: var(--radius-sm);
    cursor: pointer;
    border: 1px solid transparent;
    transition: background-color 100ms ease, border-color 100ms ease;
  }
  .wf-row:hover { background: var(--bg-hover); }
  .wf-row.active {
    background: var(--accent-soft);
    border-color: color-mix(in srgb, var(--accent-2) 55%, transparent);
  }

  .wf-label {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: 11.5px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .wf-swatch {
    width: 7px;
    height: 7px;
    transform: rotate(45deg);
    flex-shrink: 0;
  }

  .wf-track {
    position: relative;
    height: 16px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--border) 38%, transparent);
    overflow: hidden;
  }

  .wf-bar {
    position: absolute;
    top: 2px;
    bottom: 2px;
    min-width: 6px;
    border-radius: 2px;
    transition: width 240ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .wf-ms {
    font-family: var(--font-mono);
    font-size: 11px;
    text-align: right;
    color: var(--text-muted);
  }

  .st-formation { background: #38bdf8; }
  .st-storage { background: #3b82f6; }
  .st-lifecycle { background: #fbc499; }
  .st-retrieval { background: #6fa8ff; }
  .st-context { background: #72e6b1; }
  .st-model { background: #a78bfa; }
  .st-err { background: #ef4444; }

  /* ---------- Timeline & Funnel ---------- */
  .timeline {
    position: relative;
    padding-left: 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .timeline::before {
    content: "";
    position: absolute;
    left: 6px;
    top: 4px;
    bottom: 4px;
    width: 1px;
    background: var(--border-strong);
  }
  .tl-item {
    position: relative;
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 9px 11px;
  }
  .tl-dot {
    position: absolute;
    left: -17.5px;
    top: 12px;
    width: 8px;
    height: 8px;
    transform: rotate(45deg);
    background: var(--accent-2);
    border: 1.5px solid var(--bg-panel);
  }
  .tl-dot.red { background: var(--red); }
  .tl-dot.amber { background: var(--amber); }
  .tl-dot.green { background: var(--green); }

  .funnel {
    display: flex;
    align-items: stretch;
    gap: 6px;
    flex-wrap: wrap;
  }
  .funnel-step {
    flex: 1;
    min-width: 96px;
    background: var(--bg-panel-deep);
    border: 1px solid var(--border);
    border-top: 2px solid var(--accent-2);
    border-radius: var(--radius-sm);
    padding: 9px 11px;
  }
  .funnel-step .num {
    font-family: var(--font-mono);
    font-size: 20px;
    font-weight: 650;
    margin-top: 2px;
  }
  .funnel-arrow {
    align-self: center;
    color: var(--text-dim);
    font-family: var(--font-mono);
  }

  .pipeline {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .stage-node {
    padding: 8px 12px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--bg-panel-deep);
    cursor: pointer;
    min-width: 112px;
    text-align: left;
    transition: border-color 120ms ease, background-color 120ms ease;
  }
  .stage-node:hover:not(:disabled) { border-color: var(--accent-2); }
  .stage-node.active {
    border-color: var(--accent-2);
    background: var(--accent-soft);
  }
  .stage-node.dimmed { opacity: 0.42; cursor: default; }
  .stage-node.err { border-color: var(--red); background: var(--red-soft); }

  .pre-json {
    margin: 6px 0 0;
    padding: 11px 12px;
    background: var(--bg-code);
    color: #dbeafe;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-sm);
    font-family: var(--font-mono);
    font-size: 11.5px;
    line-height: 1.55;
    overflow-x: auto;
    max-height: 360px;
    white-space: pre-wrap;
    word-break: break-word;
  }

  details summary {
    cursor: pointer;
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--accent-text);
    user-select: none;
    margin-top: 7px;
  }

  .kv {
    display: grid;
    grid-template-columns: 118px minmax(0, 1fr);
    gap: 6px 10px;
    font-size: 12px;
  }
  .kv-k {
    color: var(--text-dim);
    font-family: var(--font-mono);
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .req-item {
    padding: 9px 11px;
    border-bottom: 1px solid var(--border);
    cursor: pointer;
    transition: background-color 100ms ease;
  }
  .req-item:hover { background: var(--bg-hover); }
  .req-item.active {
    background: var(--accent-soft);
    box-shadow: inset 3px 0 0 var(--accent-2);
  }
  .req-item:last-child { border-bottom: none; }

  .req-search-box {
    padding: 8px 10px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-panel-deep);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .empty {
    padding: 24px 18px;
    text-align: center;
    color: var(--text-muted);
    font-size: 12px;
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius);
    background: var(--bg-panel-deep);
  }

  .field-row {
    display: flex;
    gap: 9px;
    flex-wrap: wrap;
    align-items: end;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .field label {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.05em;
    color: var(--text-dim);
    text-transform: uppercase;
  }

  .check-line {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    color: var(--text-muted);
    cursor: pointer;
  }

  .toast {
    position: fixed;
    right: 18px;
    bottom: 18px;
    background: var(--bg-panel);
    border: 1px solid var(--border-strong);
    color: var(--text);
    padding: 9px 14px;
    border-radius: var(--radius);
    font-size: 12px;
    box-shadow: 0 12px 32px rgba(2, 6, 18, 0.55);
    z-index: 90;
    display: none;
  }
  .toast.show { display: block; }
  .toast.err { border-color: var(--red); color: var(--red); }

  .diag-step {
    display: grid;
    grid-template-columns: 104px 72px minmax(0, 1fr);
    gap: 10px;
    padding: 9px 11px;
    border-bottom: 1px solid var(--border);
    align-items: start;
  }
  .diag-step:last-child { border-bottom: none; }

  @media (max-width: 980px) {
    .app { grid-template-columns: 176px minmax(0, 1fr); }
    .split-explorer, .split-requests, .grid-2, .grid-3 { grid-template-columns: 1fr; }
    .scope-bar { display: none; }
    .dist-layout { grid-template-columns: 1fr; justify-items: start; }
    .wf-header, .wf-row { grid-template-columns: 126px minmax(0, 1fr) 56px; }
  }
</style>
</head>
<body>
<div class="app">
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square">
          <path d="M5 9L9 5H19V15L15 19H5V9Z" fill="rgba(5,98,239,0.16)" />
          <path d="M9 12H15" />
          <path d="M12 9V15" />
        </svg>
      </div>
      <span>Cortex Studio</span>
      <span class="brand-sub">DevTools</span>
      <span class="pill-local" id="live-pill"><span class="live-dot" aria-hidden="true"></span><span id="live-label">LOCAL-FIRST</span></span>
    </div>

    <div class="scope-bar" title="Active scope filter for Explorer, Lab, Context, and Diagnostics">
      <label for="g-ns">ns</label>
      <input id="g-ns" placeholder="all" />
      <span class="scope-sep"></span>
      <label for="g-user">user</label>
      <input id="g-user" placeholder="all" />
      <span class="scope-sep"></span>
      <label for="g-agent">agent</label>
      <input id="g-agent" placeholder="all" />
    </div>

    <div class="topbar-actions">
      <button class="btn sm" id="btn-seed">Seed demo</button>
      <button class="btn sm" id="btn-import">Import JSON</button>
      <input type="file" id="import-file" accept=".json,application/json" style="display:none;" />
      <button class="btn sm" id="btn-export">Export JSON</button>
      <button class="btn sm" id="btn-theme">Light</button>
      <button class="btn sm primary" id="btn-refresh">Refresh</button>
    </div>
  </header>

  <aside class="rail">
    <div class="rail-label">Inspect</div>
    <button class="nav-btn active" data-view="overview">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg><span>Overview</span></span>
      <span class="nav-kbd">1</span>
    </button>
    <button class="nav-btn" data-view="playground">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="6 4 20 12 6 20 6 4"/></svg><span>Playground</span></span>
      <span class="nav-kbd">P</span>
    </button>
    <button class="nav-btn" data-view="memories">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg><span>Memories</span></span>
      <span class="nav-kbd">2</span>
    </button>
    <button class="nav-btn" data-view="formation">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="2"/></svg><span>Formation</span></span>
      <span class="nav-kbd">3</span>
    </button>
    <button class="nav-btn" data-view="retrieval">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg><span>Retrieval</span></span>
      <span class="nav-kbd">4</span>
    </button>
    <button class="nav-btn" data-view="context">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>Context</span></span>
      <span class="nav-kbd">5</span>
    </button>

    <div class="rail-label">Trace &amp; Verify</div>
    <button class="nav-btn" data-view="requests">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h7M14 7h7M3 12h12M19 12h2M3 17h4M11 17h10"/><circle cx="12" cy="7" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="9" cy="17" r="2"/></svg><span>Request Traces</span></span>
      <span class="nav-kbd">6</span>
    </button>
    <button class="nav-btn" data-view="diagnostics">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l9 16H3L12 3z"/><path d="M12 9v4M12 16h.01"/></svg><span>Diagnostics</span></span>
      <span class="nav-kbd">7</span>
    </button>
    <button class="nav-btn" data-view="connectors">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/></svg><span>Connectors</span></span>
      <span class="nav-kbd">8</span>
    </button>
    <button class="nav-btn" data-view="strategies">
      <span class="nav-left"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/></svg><span>Strategy Lab</span></span>
      <span class="nav-kbd">9</span>
    </button>

    <div class="rail-foot">
      <div><strong>100% local &amp; account-free</strong></div>
      <div id="rail-paths" class="rail-paths">Loading storage...</div>
      <div style="margin-top:8px;">Keys: <span class="nav-kbd">/</span> search &middot; <span class="nav-kbd">P</span> playground &middot; <span class="nav-kbd">1-9</span> tabs &middot; <span class="nav-kbd">Esc</span> close</div>
    </div>
  </aside>

  <main class="main">
    <!-- OVERVIEW -->
    <section class="view active" id="view-overview">
      <div class="page-head">
        <div>
          <div class="page-kicker">01 &middot; Telemetry</div>
          <h1>Overview</h1>
          <p>Live local state of stored memories, conflicts, traces, latency waterfalls, and correlated request pipelines.</p>
        </div>
        <div class="toolbar">
          <button class="btn sm" onclick="nav('memories')">Open Explorer</button>
          <button class="btn sm" onclick="nav('requests')">Trace Waterfall</button>
          <button class="btn sm primary" onclick="nav('retrieval')">Test Recall</button>
        </div>
      </div>

      <div class="kpi-grid" id="ov-kpis"></div>

      <div class="grid-2">
        <div class="card card-bp">
          <div class="card-head">
            <div class="card-title"><span class="card-dot"></span>Memory Status &amp; Type Distribution</div>
            <span class="mono small dim" id="ov-cache-stat"></span>
          </div>
          <div id="ov-dist"></div>
        </div>
        <div class="card">
          <div class="card-head">
            <div class="card-title"><span class="card-dot"></span>Local Storage &amp; Connectors</div>
            <span class="badge b-green">127.0.0.1 only</span>
          </div>
          <div id="ov-storage" class="kv"></div>
        </div>
      </div>

      <div class="card card-bp">
        <div class="card-head">
          <div class="card-title"><span class="card-dot"></span>Recent Correlated Requests &amp; Stage Breakdown</div>
          <button class="btn sm" onclick="nav('requests')">View all pipelines</button>
        </div>
        <div id="ov-requests"></div>
      </div>
    </section>

    <!-- MEMORIES -->
    <section class="view" id="view-memories">
      <div class="page-head">
        <div>
          <div class="page-kicker">02 &middot; Storage</div>
          <h1>Memory Explorer</h1>
          <p>Browse, search, inspect provenance &amp; timelines, resolve conflicts, consolidate, decay, or forget records.</p>
        </div>
        <div class="toolbar">
          <button class="btn sm" id="btn-consolidate-dry">Consolidate (dry)</button>
          <button class="btn sm" id="btn-consolidate-run">Consolidate (apply)</button>
          <button class="btn sm" id="btn-decay-dry">Decay (dry)</button>
          <button class="btn sm" id="btn-decay-run">Decay (apply)</button>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <input class="input" id="mem-search" placeholder="Search content, ID, source, metadata (/) ..." style="min-width:240px;flex:1;" />
          <select class="select" id="mem-status">
            <option value="">All statuses</option>
            <option value="active">active</option>
            <option value="superseded">superseded</option>
            <option value="archived">archived</option>
            <option value="expired">expired</option>
          </select>
          <select class="select" id="mem-type">
            <option value="">All types</option>
            <option value="semantic">semantic</option>
            <option value="episodic">episodic</option>
            <option value="procedural">procedural</option>
            <option value="preference">preference</option>
            <option value="fact">fact</option>
          </select>
          <input class="input" id="mem-source" placeholder="source" style="width:110px;" />
          <label class="check-line"><input type="checkbox" id="mem-conflicts" /> Conflicts only</label>
          <button class="btn sm primary" id="btn-mem-filter">Apply</button>
        </div>
      </div>

      <div id="mem-maint-out" style="display:none;" class="card"></div>

      <div class="split-explorer">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Content / ID</th>
                <th>Type</th>
                <th>Status</th>
                <th>Imp</th>
                <th>Conf</th>
                <th>Reinf</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody id="mem-tbody"></tbody>
          </table>
        </div>

        <div class="card card-bp" id="mem-detail">
          <div class="empty">Select any memory row to inspect details, provenance, conflicts, lifecycle timeline, and related traces.</div>
        </div>
      </div>
    </section>

    <!-- FORMATION -->
    <section class="view" id="view-formation">
      <div class="page-head">
        <div>
          <div class="page-kicker">03 &middot; Ingestion</div>
          <h1>Formation Inspector</h1>
          <p>Submit raw interactions, run <code>remember()</code>, and inspect every store, skip, duplicate reinforcement, or conflict decision.</p>
        </div>
      </div>

      <div class="card card-bp">
        <div class="field">
          <label for="form-input">Raw interaction / message</label>
          <textarea class="textarea" id="form-input" placeholder="e.g. Hi there! I primarily use TypeScript for backend API development."></textarea>
        </div>
        <div class="field-row" style="margin-top:10px;">
          <div class="field">
            <label for="form-source">Source</label>
            <input class="input" id="form-source" value="studio" style="width:120px;" />
          </div>
          <div class="field">
            <label for="form-corr">Correlation ID</label>
            <input class="input mono" id="form-corr" placeholder="auto" style="width:150px;" />
          </div>
          <div class="field">
            <label for="form-idem">Idempotency Key</label>
            <input class="input mono" id="form-idem" placeholder="optional" style="width:140px;" />
          </div>
          <div class="field">
            <label for="form-ttl">TTL (ms)</label>
            <input class="input mono" id="form-ttl" placeholder="optional" type="number" style="width:105px;" />
          </div>
          <button class="btn primary" id="btn-form-run">Run remember()</button>
        </div>
      </div>

      <div id="form-result"></div>

      <div class="card">
        <div class="card-head">
          <div class="card-title"><span class="card-dot"></span>Recent Formation Traces</div>
          <button class="btn sm" id="btn-form-history">Reload</button>
        </div>
        <div id="form-history"></div>
      </div>
    </section>

    <!-- RETRIEVAL -->
    <section class="view" id="view-retrieval">
      <div class="page-head">
        <div>
          <div class="page-kicker">04 &middot; Scoring</div>
          <h1>Retrieval Playground &amp; Inspector</h1>
          <p>Inspect lexical, semantic, importance, recency, reinforcement, strength, reranking deltas, and rejection reasons.</p>
        </div>
      </div>

      <div class="card card-bp">
        <div class="field-row">
          <div class="field" style="flex:1;min-width:220px;">
            <label for="ret-query">Query</label>
            <input class="input" id="ret-query" value="server programming stack" />
          </div>
          <div class="field">
            <label for="ret-strategy">Strategy</label>
            <select class="select" id="ret-strategy">
              <option value="hybrid">hybrid</option>
              <option value="semantic">semantic</option>
              <option value="lexical">lexical</option>
            </select>
          </div>
          <div class="field">
            <label for="ret-limit">Limit</label>
            <input class="input mono" id="ret-limit" type="number" value="5" min="1" max="50" style="width:72px;" />
          </div>
          <div class="field">
            <label for="ret-asof">Temporal asOf (ISO)</label>
            <input class="input mono" id="ret-asof" placeholder="now" style="width:180px;" />
          </div>
          <div class="field">
            <label for="ret-corr">Correlation ID</label>
            <input class="input mono" id="ret-corr" placeholder="optional" style="width:140px;" />
          </div>
          <button class="btn primary" id="btn-ret-run">Run recall()</button>
        </div>
      </div>

      <div id="ret-result"></div>
    </section>

    <!-- CONTEXT -->
    <section class="view" id="view-context">
      <div class="page-head">
        <div>
          <div class="page-kicker">05 &middot; Budget</div>
          <h1>Context Inspector</h1>
          <p>Trace <code>available &rarr; retrieved &rarr; selected &rarr; compressed &rarr; injected</code> and inspect exact tokens sent to the model.</p>
        </div>
      </div>

      <div class="card card-bp">
        <div class="field-row">
          <div class="field" style="flex:1;min-width:200px;">
            <label for="ctx-query">Query</label>
            <input class="input" id="ctx-query" value="server programming stack" />
          </div>
          <div class="field">
            <label for="ctx-budget">Token Budget</label>
            <input class="input mono" id="ctx-budget" type="number" value="96" min="10" style="width:92px;" />
          </div>
          <div class="field">
            <label for="ctx-max">Max Memories</label>
            <input class="input mono" id="ctx-max" type="number" value="5" min="1" style="width:92px;" />
          </div>
          <div class="field">
            <label for="ctx-strategy">Strategy</label>
            <select class="select" id="ctx-strategy">
              <option value="hybrid">hybrid</option>
              <option value="semantic">semantic</option>
              <option value="lexical">lexical</option>
            </select>
          </div>
          <div class="field">
            <label for="ctx-corr">Correlation ID</label>
            <input class="input mono" id="ctx-corr" placeholder="auto" style="width:130px;" />
          </div>
          <label class="check-line"><input type="checkbox" id="ctx-dedup" checked /> Dedup</label>
          <label class="check-line"><input type="checkbox" id="ctx-compress" checked /> Compress</label>
          <button class="btn primary" id="btn-ctx-run">Assemble</button>
        </div>

        <div class="grid-2" style="margin-top:10px;">
          <div class="field">
            <label for="ctx-sys">System Instructions</label>
            <textarea class="textarea" id="ctx-sys" style="min-height:52px;">You are a concise TypeScript engineering assistant.</textarea>
          </div>
          <div class="field">
            <label for="ctx-rag">Knowledge / RAG Snippet</label>
            <textarea class="textarea" id="ctx-rag" style="min-height:52px;">Cortex stores memories locally with zero cloud dependency.</textarea>
          </div>
        </div>
        <div class="field" style="margin-top:8px;">
          <label for="ctx-tool">Tool Result Snippet (optional)</label>
          <input class="input mono" id="ctx-tool" placeholder="e.g. git status: clean" />
        </div>
      </div>

      <div id="ctx-result"></div>
    </section>

    <!-- REQUEST TRACES -->
    <section class="view" id="view-requests">
      <div class="page-head">
        <div>
          <div class="page-kicker">06 &middot; End-to-End Tracking</div>
          <h1>Request Traces</h1>
          <p>Correlated waterfall spans across Formation, Storage, Lifecycle, Retrieval &amp; Ranking, Context, and Model.</p>
        </div>
        <div class="toolbar">
          <button class="btn sm active" id="btn-tr-mode-pipe">Pipelines &amp; Waterfall</button>
          <button class="btn sm" id="btn-tr-mode-diff">Compare Runs</button>
          <button class="btn sm" id="btn-tr-mode-raw">Raw Trace Log</button>
          <button class="btn sm danger" id="btn-tr-clear">Clear Traces</button>
        </div>
      </div>

      <div id="tr-pipe-view" class="split-requests">
        <div class="card" style="padding:0;overflow:hidden;">
          <div class="req-search-box">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-weight:600;font-size:12px;">Correlated Requests</span>
              <span class="mono small dim" id="req-count">0</span>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <input class="input mono" id="req-filter" placeholder="filter correlationId..." style="flex:1;padding:4px 7px;font-size:11px;" />
              <label class="check-line small"><input type="checkbox" id="req-errors-only" /> Errors</label>
            </div>
          </div>
          <div id="req-list" style="max-height:580px;overflow-y:auto;"></div>
        </div>
        <div id="req-detail" class="card card-bp">
          <div class="empty">Select a correlated request on the left to inspect its stage waterfall and raw span payloads.</div>
        </div>
      </div>

      <div id="tr-diff-view" style="display:none;flex-direction:column;gap:12px;">
        <div class="card card-bp">
          <div class="field-row">
            <div class="field" style="flex:1;min-width:200px;">
              <label for="diff-a">Run A (Baseline)</label>
              <select class="select mono" id="diff-a"></select>
            </div>
            <div class="field" style="flex:1;min-width:200px;">
              <label for="diff-b">Run B (Candidate)</label>
              <select class="select mono" id="diff-b"></select>
            </div>
            <button class="btn primary" id="btn-diff-run">Compare</button>
          </div>
        </div>
        <div id="diff-result"></div>
      </div>

      <div id="tr-raw-view" style="display:none;flex-direction:column;gap:10px;">
        <div class="card">
          <div class="toolbar">
            <select class="select" id="raw-kind">
              <option value="">All kinds</option>
              <option value="formation">formation</option>
              <option value="storage">storage</option>
              <option value="lifecycle">lifecycle</option>
              <option value="consolidation">consolidation</option>
              <option value="decay">decay</option>
              <option value="retrieval">retrieval</option>
              <option value="context">context</option>
              <option value="model_call">model_call</option>
            </select>
            <input class="input mono" id="raw-corr" placeholder="correlationId filter" style="width:200px;" />
            <button class="btn sm primary" id="btn-raw-load">Filter</button>
          </div>
        </div>
        <div id="raw-list"></div>
      </div>
    </section>

    <!-- MEMORY PLAYGROUND -->
    <section class="view" id="view-playground">
      <div class="page-head">
        <div>
          <div class="page-kicker">Interactive Laboratory</div>
          <h1>Memory Playground</h1>
          <p>Test <code>Input &rarr; Remember &rarr; Inspect &rarr; Query &rarr; Recall &rarr; Trace</code> directly against the real Cortex runtime. Every run emits real traces into Request Traces.</p>
        </div>
        <div class="toolbar">
          <button class="btn sm" onclick="nav('requests')">Open Traces</button>
        </div>
      </div>

      <div class="grid-2" style="gap:12px;margin-bottom:12px;">
        <div class="card card-bp">
          <div class="card-head">
            <div class="card-title"><span class="card-dot"></span>INPUT &middot; Remember</div>
            <span class="badge b-blue">Real runtime</span>
          </div>
          <div class="field">
            <label for="pg-content">Plain text or conversation snippet</label>
            <textarea class="textarea" id="pg-content" style="min-height:84px;">User prefers PostgreSQL and primarily writes TypeScript for backend APIs.</textarea>
          </div>
          <div class="grid-2" style="gap:8px;margin-top:8px;">
            <div class="field">
              <label for="pg-source">Source</label>
              <input class="input mono" id="pg-source" value="playground" />
            </div>
            <div class="field">
              <label for="pg-meta">Metadata JSON (optional)</label>
              <input class="input mono" id="pg-meta" placeholder='{"channel":"lab"}' />
            </div>
          </div>
          <div class="toolbar" style="margin-top:10px;justify-content:space-between;">
            <span class="small muted">Uses global scope bar above</span>
            <button class="btn primary" id="btn-pg-remember">Remember</button>
          </div>
        </div>

        <div class="card card-bp">
          <div class="card-head">
            <div class="card-title"><span class="card-dot"></span>EXTRACTED MEMORY</div>
            <span class="mono small muted" id="pg-rem-meta">Ready</span>
          </div>
          <div id="pg-rem-out"><div class="empty">Click <strong>Remember</strong> to run the real Cortex remember pipeline and inspect extracted memories, IDs, confidence, metadata, and trace.</div></div>
        </div>
      </div>

      <div class="card card-bp" style="margin-bottom:12px;">
        <div class="card-head">
          <div class="card-title"><span class="card-dot"></span>STRATEGY CONFIGURATION &amp; QUERY</div>
          <span class="small muted">Populated from live Cortex strategy registry</span>
        </div>
        <div class="field-row" style="margin-bottom:10px;">
          <div class="field" style="min-width:160px;">
            <label for="pg-search">Search</label>
            <select class="select" id="pg-search"></select>
          </div>
          <div class="field" style="min-width:160px;">
            <label for="pg-retrieval">Retrieval</label>
            <select class="select" id="pg-retrieval"></select>
          </div>
          <div class="field" style="min-width:170px;">
            <label for="pg-ranking">Ranking</label>
            <select class="select" id="pg-ranking"></select>
          </div>
          <div class="field" style="min-width:160px;">
            <label for="pg-context">Context</label>
            <select class="select" id="pg-context"></select>
          </div>
          <div class="field">
            <label for="pg-topk">Top K</label>
            <input class="input mono" id="pg-topk" type="number" value="5" min="1" max="50" style="width:72px;" />
          </div>
          <div class="field">
            <label for="pg-budget">Token Budget</label>
            <input class="input mono" id="pg-budget" type="number" value="96" min="16" max="4096" style="width:88px;" />
          </div>
        </div>
        <div class="field-row">
          <div class="field" style="flex:1;min-width:220px;">
            <label for="pg-query">Query</label>
            <input class="input" id="pg-query" value="What database does the user prefer?" />
          </div>
          <button class="btn primary" id="btn-pg-recall">Run Recall</button>
        </div>
      </div>

      <div id="pg-rec-out"><div class="empty">Click <strong>Run Recall</strong> to inspect the full retrieval pipeline, candidate scores, filtering decisions, and final context.</div></div>
    </section>

    <!-- DIAGNOSTICS -->
    <section class="view" id="view-diagnostics">
      <div class="page-head">
        <div>
          <div class="page-kicker">07 &middot; Verification</div>
          <h1>Diagnostics, Evals &amp; Experiments</h1>
          <p>Pinpoint which pipeline stage dropped an expected memory, run regression checks, and compare retrieval strategies.</p>
        </div>
      </div>

      <div class="tabs">
        <button class="tab active" data-dtab="diag">Failure Diagnosis</button>
        <button class="tab" data-dtab="evals">Eval Suite (14 cases)</button>
        <button class="tab" data-dtab="exp">A/B Experiments</button>
      </div>

      <div id="dtab-diag">
        <div class="card card-bp">
          <div class="field-row">
            <div class="field" style="flex:1;min-width:190px;">
              <label for="dg-query">Query</label>
              <input class="input" id="dg-query" value="server programming stack" />
            </div>
            <div class="field" style="width:180px;">
              <label for="dg-term">Expected Term</label>
              <input class="input" id="dg-term" value="typescript" />
            </div>
            <div class="field">
              <label for="dg-limit">Limit</label>
              <input class="input mono" id="dg-limit" type="number" value="5" style="width:72px;" />
            </div>
            <div class="field">
              <label for="dg-budget">Budget</label>
              <input class="input mono" id="dg-budget" type="number" value="80" style="width:76px;" />
            </div>
            <button class="btn primary" id="btn-dg-run">Diagnose</button>
          </div>
          <div class="field" style="margin-top:8px;">
            <label for="dg-model">Optional Model Output (to check Stage 7 model grounding)</label>
            <textarea class="textarea" id="dg-model" style="min-height:48px;" placeholder="Paste actual assistant answer here..."></textarea>
          </div>
        </div>
        <div id="dg-result" style="margin-top:12px;"></div>
      </div>

      <div id="dtab-evals" style="display:none;">
        <div class="card card-bp">
          <div class="toolbar">
            <select class="select" id="ev-strategy">
              <option value="hybrid">hybrid</option>
              <option value="semantic">semantic</option>
              <option value="lexical">lexical</option>
            </select>
            <label class="check-line"><input type="checkbox" id="ev-rerank" checked /> Reranking</label>
            <label class="check-line"><input type="checkbox" id="ev-dedup" checked /> Deduplicate</label>
            <label class="check-line"><input type="checkbox" id="ev-compress" /> Compress</label>
            <button class="btn primary" id="btn-ev-run">Run Eval Suite</button>
          </div>
        </div>
        <div id="ev-result" style="margin-top:12px;"></div>
      </div>

      <div id="dtab-exp" style="display:none;">
        <div class="card card-bp">
          <div class="toolbar">
            <span class="muted">Compares Lexical Baseline vs Semantic Only vs Hybrid + Rerank + Compress with MRR regression gate.</span>
            <button class="btn primary" id="btn-exp-run">Run A/B Experiment</button>
          </div>
          <div class="field" style="margin-top:10px;">
            <label for="exp-dataset">Optional Custom Dataset JSON (array of ExperimentSample)</label>
            <textarea class="textarea" id="exp-dataset" style="min-height:68px;" placeholder='[{"id":"custom-1","observations":["I use Postgres for billing."],"query":"billing database","expectedTerms":["postgres"],"k":1,"tokenBudget":40}]'></textarea>
          </div>
        </div>
        <div id="exp-result" style="margin-top:12px;"></div>
      </div>
    </section>

    <!-- CONNECTORS -->
    <section class="view" id="view-connectors">
      <div class="page-head">
        <div>
          <div class="page-kicker">08 &middot; Adapters</div>
          <h1>Connectors</h1>
          <p>Check local storage paths and optional cloud/provider adapters without exposing API keys.</p>
        </div>
        <div class="toolbar">
          <button class="btn sm primary" id="btn-conn-ping">Ping Connectors</button>
        </div>
      </div>
      <div class="card card-bp">
        <div id="conn-grid" class="kpi-grid"></div>
      </div>
      <div class="card">
        <div class="card-head"><div class="card-title"><span class="card-dot"></span>Environment Variables</div></div>
        <div class="small muted">Keys are read strictly from your local environment and never sent to Studio responses or persisted to disk.</div>
        <pre class="pre-json" style="margin-top:8px;">SUPERMEMORY_API_KEY=...   # optional @abhilov/cortex-adapter-supermemory
MEM0_API_KEY=...          # optional @abhilov/cortex-adapter-mem0
OPENAI_API_KEY=...        # optional @abhilov/cortex-adapter-providers
ANTHROPIC_API_KEY=...     # optional @abhilov/cortex-adapter-providers</pre>
      </div>
    </section>

    <!-- STRATEGY LAB -->
    <section class="view" id="view-strategies">
      <div class="page-head">
        <div>
          <div class="page-kicker">09 &middot; Replay, Benchmark &amp; Auto-Tune</div>
          <h1>Strategy Lab</h1>
          <p>Swap algorithms, replay historical runs side-by-side without mutating data, benchmark pipelines, and auto-tune configurations.</p>
        </div>
        <div class="toolbar">
          <button class="btn sm active" id="btn-st-tab-pipe">Custom Pipeline</button>
          <button class="btn sm" id="btn-st-tab-replay">Replay Debugger</button>
          <button class="btn sm" id="btn-st-tab-tune">Benchmark &amp; Auto-Tune</button>
        </div>
      </div>

      <div id="st-pane-pipe">
      <div class="card card-bp">
        <div class="field-row">
          <div class="field" style="flex:1;min-width:200px;">
            <label for="st-query">Query</label>
            <input class="input" id="st-query" value="server programming stack" />
          </div>
          <div class="field">
            <label for="st-search">Search</label>
            <select class="select" id="st-search">
              <option value="hybrid">HybridSearch</option>
              <option value="bm25">BM25Search</option>
              <option value="vector">VectorSearch</option>
            </select>
          </div>
          <div class="field">
            <label for="st-rank">Ranking</label>
            <select class="select" id="st-rank">
              <option value="rrf">ReciprocalRankFusion</option>
              <option value="weighted">WeightedFusionRanker</option>
              <option value="cosine">CosineRanking</option>
            </select>
          </div>
          <div class="field">
            <label for="st-ret">Retrieval</label>
            <select class="select" id="st-ret">
              <option value="mmr">MMRRetriever</option>
              <option value="topk">TopKRetriever</option>
              <option value="threshold">ThresholdRetriever</option>
            </select>
          </div>
          <div class="field">
            <label for="st-dedup">Dedup</label>
            <select class="select" id="st-dedup">
              <option value="semantic">SemanticDeduplicator</option>
              <option value="cosine">CosineDeduplicator</option>
              <option value="exact">ExactHashDeduplicator</option>
            </select>
          </div>
        </div>
        <div class="field-row" style="margin-top:10px;">
          <div class="field">
            <label for="st-cons">Consolidation</label>
            <select class="select" id="st-cons">
              <option value="semantic">SemanticConsolidator</option>
              <option value="similarity">SimilarityConsolidator</option>
              <option value="time">TimeWindowConsolidator</option>
            </select>
          </div>
          <div class="field">
            <label for="st-forget">Forgetting</label>
            <select class="select" id="st-forget">
              <option value="importance">ImportanceDecay</option>
              <option value="temporal">TemporalDecay</option>
              <option value="lru">LRUForgetter</option>
              <option value="ttl">TTLForgetter</option>
            </select>
          </div>
          <div class="field">
            <label for="st-ctx">Context Selection</label>
            <select class="select" id="st-ctx">
              <option value="diversity">DiversityAwareSelector</option>
              <option value="greedy">TokenBudgetGreedy</option>
              <option value="relevance">RelevanceFirst</option>
            </select>
          </div>
          <div class="field">
            <label for="st-semw">Sem Weight</label>
            <input class="input mono" id="st-semw" type="number" step="0.1" min="0" max="1" value="0.7" style="width:74px;" />
          </div>
          <div class="field">
            <label for="st-lambda">MMR &lambda;</label>
            <input class="input mono" id="st-lambda" type="number" step="0.1" min="0" max="1" value="0.6" style="width:74px;" />
          </div>
          <div class="field">
            <label for="st-budget">Tokens</label>
            <input class="input mono" id="st-budget" type="number" min="16" value="80" style="width:76px;" />
          </div>
          <button class="btn primary" id="btn-strat-run">Run Strategy Pipeline</button>
        </div>
      </div>

      <div id="strat-result" style="margin-top:12px;"></div>
      </div>

      <div id="st-pane-replay" style="display:none;flex-direction:column;gap:12px;">
        <div class="card card-bp">
          <div class="field-row">
            <div class="field" style="flex:1;min-width:190px;">
              <label for="rp-query">Query</label>
              <input class="input" id="rp-query" value="server programming stack" />
            </div>
            <div class="field" style="width:150px;">
              <label for="rp-terms">Expected terms (csv)</label>
              <input class="input" id="rp-terms" value="typescript" />
            </div>
            <div class="field">
              <label for="rp-limit">Top-K</label>
              <input class="input mono" id="rp-limit" type="number" value="4" min="1" max="20" style="width:68px;" />
            </div>
            <div class="field">
              <label for="rp-budget">Token budget</label>
              <input class="input mono" id="rp-budget" type="number" value="96" min="16" style="width:84px;" />
            </div>
            <button class="btn primary" id="btn-rp-run">Replay Side-by-Side</button>
          </div>
          <div class="grid-2" style="margin-top:10px;">
            <div class="field-row">
              <span class="badge b-blue">ORIGINAL</span>
              <select class="select" id="rp-orig-search"><option value="hybrid">Hybrid</option><option value="bm25">BM25</option><option value="vector">Vector</option></select>
              <select class="select" id="rp-orig-rank"><option value="rrf">RRF</option><option value="weighted">Weighted</option><option value="cosine">Cosine</option></select>
              <select class="select" id="rp-orig-ret"><option value="topk">Top-K</option><option value="mmr">MMR</option><option value="threshold">Threshold</option></select>
            </div>
            <div class="field-row">
              <span class="badge b-green">REPLAY</span>
              <select class="select" id="rp-rep-search"><option value="bm25">BM25</option><option value="hybrid">Hybrid</option><option value="vector">Vector</option></select>
              <select class="select" id="rp-rep-rank"><option value="weighted">Weighted</option><option value="rrf">RRF</option><option value="cosine">Cosine</option></select>
              <select class="select" id="rp-rep-ret"><option value="mmr">MMR</option><option value="topk">Top-K</option><option value="threshold">Threshold</option></select>
            </div>
          </div>
        </div>
        <div id="rp-result"></div>
      </div>

      <div id="st-pane-tune" style="display:none;flex-direction:column;gap:12px;">
        <div class="card card-bp">
          <div class="toolbar">
            <button class="btn primary" id="btn-strat-compare">Benchmark Pipelines (bm25 / vector / hybrid / hybrid-mmr)</button>
            <input class="input mono" id="opt-lat" value="<50ms" style="width:92px;" title="Max latency constraint" />
            <input class="input mono" id="opt-tok" value="<3000" style="width:92px;" title="Max context tokens constraint" />
            <button class="btn" id="btn-opt-run">Recommend Optimal Config</button>
          </div>
        </div>
        <div id="strat-compare-result"></div>
        <div id="opt-result"></div>
      </div>
    </section>
  </main>
</div>

<div class="toast" id="toast"></div>

<script>
(function () {
  var ALL_STAGES = ['Formation', 'Storage', 'Lifecycle', 'Retrieval & Ranking', 'Context', 'Model'];
  var state = {
    view: 'overview',
    selectedMemId: null,
    memTab: 'details',
    selectedReqId: null,
    selectedStageIdx: 0,
    requests: [],
    memories: []
  };

  function el(id) { return document.getElementById(id); }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg, isErr) {
    var t = el('toast');
    t.textContent = msg;
    t.className = 'toast show' + (isErr ? ' err' : '');
    clearTimeout(toast._tm);
    toast._tm = setTimeout(function () { t.className = 'toast'; }, 2800);
  }

  function stageClass(stage, hasErr) {
    if (hasErr) return 'st-err';
    var s = String(stage || '').toLowerCase();
    if (s.indexOf('form') >= 0) return 'st-formation';
    if (s.indexOf('stor') >= 0) return 'st-storage';
    if (s.indexOf('life') >= 0 || s.indexOf('decay') >= 0 || s.indexOf('consol') >= 0) return 'st-lifecycle';
    if (s.indexOf('retriev') >= 0 || s.indexOf('rank') >= 0) return 'st-retrieval';
    if (s.indexOf('context') >= 0) return 'st-context';
    if (s.indexOf('model') >= 0) return 'st-model';
    return 'st-storage';
  }

  function getScope() {
    var s = {};
    var ns = el('g-ns').value.trim();
    var u = el('g-user').value.trim();
    var a = el('g-agent').value.trim();
    if (ns) s.namespace = ns;
    if (u) s.userId = u;
    if (a) s.agentId = a;
    return s;
  }

  function scopeQs(extra) {
    var p = new URLSearchParams();
    var s = getScope();
    Object.keys(s).forEach(function (k) { p.set(k, s[k]); });
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        if (extra[k] !== undefined && extra[k] !== '' && extra[k] !== false) {
          p.set(k, String(extra[k]));
        }
      });
    }
    var str = p.toString();
    return str ? '?' + str : '';
  }

  async function api(url, opts) {
    var res = await fetch(url, Object.assign({
      headers: { 'content-type': 'application/json' }
    }, opts || {}));
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }

  function fmtDate(d) {
    if (!d) return '—';
    try { return new Date(d).toLocaleString(); } catch (e) { return String(d); }
  }

  function fmtNum(n, dec) {
    if (typeof n !== 'number' || isNaN(n)) return '—';
    return n.toFixed(dec == null ? 2 : dec);
  }

  function statusBadge(st) {
    var cls = st === 'active' ? 'b-green'
      : st === 'superseded' ? 'b-amber'
      : st === 'archived' ? 'b-gray'
      : st === 'expired' ? 'b-red' : 'b-blue';
    return '<span class="badge ' + cls + '">' + esc(st || 'active') + '</span>';
  }

  function bar(label, val, max, colorCls, valText) {
    var pct = Math.max(0, Math.min(100, ((val || 0) / (max || 1)) * 100));
    return '<div class="score-row">' +
      '<span class="muted mono">' + esc(label) + '</span>' +
      '<div class="bar-track"><div class="bar-fill ' + (colorCls || '') + '" style="width:' + pct.toFixed(1) + '%"></div></div>' +
      '<span class="mono" style="text-align:right;">' + esc(valText != null ? valText : fmtNum(val, 2)) + '</span>' +
      '</div>';
  }

  function ringSvg(segments, total, centerVal, centerLabel) {
    var r = 42;
    var circ = 2 * Math.PI * r;
    var offset = 0;
    var arcs = '';
    if (total <= 0) {
      arcs = '<circle cx="54" cy="54" r="' + r + '" fill="none" stroke="var(--border-strong)" stroke-width="10" />';
    } else {
      arcs = '<circle cx="54" cy="54" r="' + r + '" fill="none" stroke="var(--bg-panel-deep)" stroke-width="10" />' +
        segments.map(function (seg) {
          var len = (seg.val / total) * circ;
          var html = '<circle cx="54" cy="54" r="' + r + '" fill="none" stroke="' + seg.color + '" stroke-width="10" stroke-dasharray="' + len.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" />';
          offset += len;
          return html;
        }).join('');
    }
    return '<div class="ring-wrap">' +
      '<svg width="108" height="108" viewBox="0 0 108 108">' + arcs + '</svg>' +
      '<div class="ring-center"><span class="ring-num">' + esc(centerVal) + '</span><span class="ring-sub">' + esc(centerLabel) + '</span></div>' +
    '</div>';
  }

  function jsonBlock(obj, label) {
    return '<details><summary>' + esc(label || 'Expand raw JSON') + '</summary><pre class="pre-json">' +
      esc(JSON.stringify(obj, null, 2)) + '</pre></details>';
  }

  function copyText(txt, label) {
    if (!navigator.clipboard) { toast('Clipboard unavailable', true); return; }
    navigator.clipboard.writeText(txt).then(function () {
      toast('Copied ' + (label || 'text'));
    }).catch(function () {
      toast('Copy failed', true);
    });
  }

  window.copyRaw = function (idx) {
    var m = state.memories[idx];
    if (m) copyText(JSON.stringify(m, null, 2), 'memory JSON');
  };

  window.copyCid = function (cid) {
    copyText(cid, 'correlationId');
  };

  window.copyPrompt = function () {
    var p = el('ctx-prompt-pre');
    if (p) copyText(p.textContent || '', 'assembled prompt');
  };

  window.jumpToTraceKind = function (kind) {
    nav('requests');
    el('btn-tr-mode-raw').click();
    el('raw-kind').value = kind;
    loadRawTraces();
  };

  window.nav = function (view) {
    state.view = view;
    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + view);
    });
    document.querySelectorAll('.nav-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.view === view);
    });
    if (view === 'overview') loadOverview();
    if (view === 'playground') loadStrategyRegistry();
    if (view === 'memories') loadMemories();
    if (view === 'formation') loadFormationHistory();
    if (view === 'requests') { loadStrategyRegistry(); loadRequests(); }
    if (view === 'connectors') loadConnectors();
  };

  // Theme
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    el('btn-theme').textContent = theme === 'dark' ? 'Light' : 'Dark';
    try { localStorage.setItem('cortex_studio_theme', theme); } catch (e) {}
  }
  try {
    var savedTheme = localStorage.getItem('cortex_studio_theme');
    if (savedTheme === 'light' || savedTheme === 'dark') applyTheme(savedTheme);
  } catch (e) {}
  el('btn-theme').onclick = function () {
    var cur = document.documentElement.getAttribute('data-theme') || 'dark';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  };

  // OVERVIEW
  async function loadOverview() {
    try {
      var data = await api('/api/overview' + scopeQs());
      el('rail-paths').textContent = 'mem: ' + data.dataPath + '\\ntrace: ' + data.tracePath;
      var ts = data.traceStats || {};
      var ec = data.embedderCache || {};
      var totalLookups = (ec.hits || 0) + (ec.misses || 0);
      var hitRate = totalLookups > 0 ? Math.round((ec.hits / totalLookups) * 100) + '%' : '—';

      el('ov-kpis').innerHTML =
        kpi('Memories', data.totalMemories, (data.byStatus.active || 0) + ' active', null, 'var(--accent-2)') +
        kpi('Open Conflicts', data.openConflicts, data.openConflicts > 0 ? 'Needs review' : 'Clean', data.openConflicts > 0 ? 'var(--amber)' : 'var(--green)', data.openConflicts > 0 ? 'var(--amber)' : 'var(--green)') +
        kpi('Traces', ts.totalCount || 0, (ts.errorCount || 0) + ' error(s)', (ts.errorCount || 0) > 0 ? 'var(--red)' : null, (ts.errorCount || 0) > 0 ? 'var(--red)' : 'var(--cyan)') +
        kpi('Avg / p95 ms', fmtNum(ts.avgDurationMs || 0, 1) + ' / ' + fmtNum(ts.p95DurationMs || 0, 1), 'Recorded operations', null, 'var(--accent-2)') +
        kpi('Tokens Used', ts.totalTokens || 0, 'Est. $' + fmtNum(ts.totalCostUsd || 0, 5), null, 'var(--purple)') +
        kpi('Cache Hit Rate', hitRate, (ec.size || 0) + ' cached vectors', null, 'var(--green)');

      var stObj = data.byStatus || {};
      var maxSt = Math.max(1, data.totalMemories);
      var segs = [
        { val: stObj.active || 0, color: 'var(--green)' },
        { val: stObj.superseded || 0, color: 'var(--amber)' },
        { val: stObj.archived || 0, color: 'var(--text-dim)' },
        { val: stObj.expired || 0, color: 'var(--red)' }
      ].filter(function (s) { return s.val > 0; });

      var barsHtml = '';
      Object.keys(stObj).forEach(function (k) {
        var c = k === 'active' ? 'green' : k === 'superseded' ? 'amber' : k === 'expired' ? 'red' : '';
        barsHtml += bar(k, stObj[k], maxSt, c, stObj[k]);
      });
      var types = Object.keys(data.byType || {});
      if (types.length) {
        barsHtml += '<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;">' +
          types.map(function (t) {
            return '<span class="badge b-blue">' + esc(t) + ': ' + data.byType[t] + '</span>';
          }).join('') + '</div>';
      }
      el('ov-dist').innerHTML = '<div class="dist-layout">' +
        ringSvg(segs, data.totalMemories || 0, data.totalMemories || 0, 'total') +
        '<div style="width:100%;">' + (barsHtml || '<div class="muted">No memories yet.</div>') + '</div></div>';
      el('ov-cache-stat').textContent = 'hits ' + (ec.hits || 0) + ' / misses ' + (ec.misses || 0);

      var conn = await api('/api/connectors');
      var kindsHtml = Object.keys(ts.byKind || {}).map(function (k) {
        return '<button type="button" class="badge b-gray chip-btn" style="margin:0 4px 4px 0;" onclick="jumpToTraceKind(\\'' + esc(k) + '\\')">' + esc(k) + ':' + ts.byKind[k] + '</button>';
      }).join('');
      el('ov-storage').innerHTML =
        '<div class="kv-k">Mode</div><div>' + esc(data.mode) + ' (account-free)</div>' +
        '<div class="kv-k">Memory File</div><div class="mono small">' + esc(data.dataPath) + '</div>' +
        '<div class="kv-k">Trace File</div><div class="mono small">' + esc(data.tracePath) + '</div>' +
        '<div class="kv-k">Connectors</div><div>' +
          '<span class="badge b-green" style="margin:0 4px 4px 0;">local:active</span>' +
          '<span class="badge ' + (conn.supermemory.configured ? 'b-green' : 'b-gray') + '" style="margin:0 4px 4px 0;">supermemory:' + (conn.supermemory.configured ? 'ready' : 'unset') + '</span>' +
          '<span class="badge ' + (conn.mem0.configured ? 'b-green' : 'b-gray') + '">mem0:' + (conn.mem0.configured ? 'ready' : 'unset') + '</span>' +
        '</div>' +
        '<div class="kv-k">Trace Kinds</div><div>' + (kindsHtml || '<span class="dim small">none yet</span>') + '</div>';

      var reqs = data.recentRequests || [];
      if (!reqs.length) {
        el('ov-requests').innerHTML = '<div class="empty">No correlated requests recorded yet. Click <strong>Seed demo</strong> to generate a full end-to-end pipeline trace.</div>';
      } else {
        el('ov-requests').innerHTML = '<div class="table-wrap" style="border:none;box-shadow:none;"><table><thead><tr><th>Correlation ID</th><th>Pipeline Timeline</th><th style="text-align:right;">Latency</th><th>Started</th></tr></thead><tbody>' +
          reqs.map(function (r) {
            var total = Math.max(0.01, r.totalDurationMs || 0.01);
            var segBar = '<div class="mix-track" style="height:8px;margin:0;">' +
              r.stages.map(function (s) {
                var w = Math.max(6, ((s.durationMs || 0.01) / total) * 100);
                return '<span class="mix-seg ' + stageClass(s.stage, Boolean(s.error)) + '" style="width:' + w.toFixed(1) + '%;" title="' + esc(s.stage + ': ' + fmtNum(s.durationMs, 2) + ' ms') + '"></span>';
              }).join('') + '</div>';
            return '<tr class="clickable" onclick="openRequest(\\'' + esc(r.correlationId) + '\\')">' +
              '<td class="mono">' + esc(r.correlationId) + (r.hasError ? ' <span class="badge b-red">ERR</span>' : '') + '</td>' +
              '<td style="min-width:220px;">' + segBar + '<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">' +
                r.stages.map(function (s) { return '<span class="badge ' + (s.error ? 'b-red' : 'b-blue') + '">' + esc(s.stage) + '</span>'; }).join('') +
              '</div></td>' +
              '<td class="mono" style="text-align:right;">' + fmtNum(r.totalDurationMs, 2) + ' ms</td>' +
              '<td class="small muted">' + esc(fmtDate(r.startedAt)) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
    } catch (e) {
      toast('Overview failed: ' + e.message, true);
    }
  }

  function kpi(label, val, sub, color, accentColor) {
    return '<div class="kpi"' + (accentColor ? ' style="--kpi-accent:' + accentColor + '"' : '') + '>' +
      '<div class="kpi-label">' + esc(label) + '</div>' +
      '<div class="kpi-value"' + (color ? ' style="color:' + color + '"' : '') + '>' + esc(val) + '</div>' +
      '<div class="kpi-sub">' + esc(sub) + '</div></div>';
  }

  window.openRequest = function (cid) {
    state.selectedReqId = cid;
    nav('requests');
  };

  // MEMORIES
  async function loadMemories() {
    try {
      var qs = scopeQs({
        q: el('mem-search').value.trim(),
        status: el('mem-status').value,
        type: el('mem-type').value,
        source: el('mem-source').value.trim(),
        conflictsOnly: el('mem-conflicts').checked ? 'true' : ''
      });
      var data = await api('/api/memories' + qs);
      state.memories = data.memories || [];
      if (!state.memories.length) {
        el('mem-tbody').innerHTML = '<tr><td colspan="7"><div class="empty" style="border:none;">No memories match the current filter.</div></td></tr>';
        return;
      }
      el('mem-tbody').innerHTML = state.memories.map(function (m) {
        var sel = m.id === state.selectedMemId ? ' selected' : '';
        var confBadge = (m.conflictsWith && m.conflictsWith.length)
          ? ' <span class="badge b-amber">CONFLICT (' + m.conflictsWith.length + ')</span>' : '';
        return '<tr class="clickable' + sel + '" data-mid="' + esc(m.id) + '">' +
          '<td><div>' + esc(m.content) + confBadge + '</div><div class="mono small dim">' + esc(m.id) + ' &middot; v' + (m.version || 1) + ' &middot; ' + esc((m.provenance && m.provenance.source) || '') + '</div></td>' +
          '<td><span class="badge b-cyan">' + esc(m.type) + '</span></td>' +
          '<td>' + statusBadge(m.status) + '</td>' +
          '<td class="mono">' + fmtNum(m.importance, 2) + '</td>' +
          '<td class="mono">' + fmtNum(m.confidence, 2) + '</td>' +
          '<td class="mono">' + (m.reinforcementCount || 0) + '</td>' +
          '<td class="small muted">' + esc(new Date(m.updatedAt).toLocaleDateString()) + '</td>' +
          '</tr>';
      }).join('');
      el('mem-tbody').querySelectorAll('tr[data-mid]').forEach(function (tr) {
        tr.onclick = function () { selectMemory(tr.getAttribute('data-mid')); };
      });
      if (state.selectedMemId) {
        selectMemory(state.selectedMemId, true);
      }
    } catch (e) {
      toast('Load memories failed: ' + e.message, true);
    }
  }

  async function selectMemory(id, silent) {
    state.selectedMemId = id;
    el('mem-tbody').querySelectorAll('tr[data-mid]').forEach(function (tr) {
      tr.classList.toggle('selected', tr.getAttribute('data-mid') === id);
    });
    try {
      var detail = await api('/api/memories/' + encodeURIComponent(id));
      renderMemoryDetail(detail.memory, detail.relatedTraces || []);
    } catch (e) {
      if (!silent) toast('Memory detail error: ' + e.message, true);
      el('mem-detail').innerHTML = '<div class="empty">Memory no longer exists.</div>';
    }
  }

  function renderMemoryDetail(m, traces) {
    var idx = state.memories.findIndex(function (x) { return x.id === m.id; });
    var tabsHtml = '<div class="tabs">' +
      ['details', 'timeline', 'traces', 'json'].map(function (t) {
        return '<button class="tab' + (state.memTab === t ? ' active' : '') + '" data-mtab="' + t + '">' +
          (t === 'details' ? 'Details' : t === 'timeline' ? 'Timeline (' + (m.history || []).length + ')' : t === 'traces' ? 'Traces (' + traces.length + ')' : 'JSON') +
          '</button>';
      }).join('') + '</div>';

    var body = '';
    if (state.memTab === 'details') {
      var conflictsHtml = '';
      if (m.conflictsWith && m.conflictsWith.length) {
        conflictsHtml = '<div style="margin-top:10px;padding:9px;border:1px solid color-mix(in srgb, var(--amber) 45%, transparent);background:var(--amber-soft);border-radius:4px;">' +
          '<div style="font-weight:600;color:var(--amber);margin-bottom:6px;">Active Conflicts</div>' +
          m.conflictsWith.map(function (cid) {
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;flex-wrap:wrap;">' +
              '<span class="mono small">' + esc(cid) + '</span>' +
              '<span class="toolbar">' +
                '<button class="btn sm" onclick="resolveConflict(\\'' + esc(m.id) + '\\',\\'' + esc(cid) + '\\',\\'supersede\\')">Keep this</button>' +
                '<button class="btn sm" onclick="resolveConflict(\\'' + esc(m.id) + '\\',\\'' + esc(cid) + '\\',\\'archive-other\\')">Archive other</button>' +
                '<button class="btn sm" onclick="resolveConflict(\\'' + esc(m.id) + '\\',\\'' + esc(cid) + '\\',\\'keep-both\\')">Keep both</button>' +
              '</span></div>';
          }).join('') + '</div>';
      }

      var relItems = [];
      if (m.supersedes) relItems.push({ label: 'supersedes', id: m.supersedes, cls: 'b-blue' });
      if (m.supersededBy) relItems.push({ label: 'supersededBy', id: m.supersededBy, cls: 'b-amber' });
      (m.mergedFrom || []).forEach(function (mid) { relItems.push({ label: 'mergedFrom', id: mid, cls: 'b-purple' }); });
      (m.conflictsWith || []).forEach(function (cid) { relItems.push({ label: 'conflictsWith', id: cid, cls: 'b-red' }); });
      var relHtml = relItems.length
        ? '<div style="margin-top:10px;padding:9px;border:1px solid var(--border);background:var(--bg-panel-deep);border-radius:4px;">' +
            '<div style="font-weight:600;margin-bottom:6px;">Relationships (' + relItems.length + ')</div>' +
            '<div class="toolbar">' + relItems.map(function (r) {
              return '<button class="btn sm" onclick="selectMemory(\\'' + esc(r.id) + '\\')">' +
                '<span class="badge ' + r.cls + '">' + esc(r.label) + '</span> ' +
                '<span class="mono small">' + esc(r.id) + '</span></button>';
            }).join('') + '</div></div>'
        : '';

      body = '<div style="font-size:13.5px;font-weight:500;margin-bottom:9px;">' + esc(m.content) + '</div>' +
        '<div class="toolbar" style="margin-bottom:11px;">' +
          statusBadge(m.status) +
          '<span class="badge b-cyan">' + esc(m.type) + '</span>' +
          '<span class="badge b-gray">v' + (m.version || 1) + '</span>' +
          '<span class="badge b-purple">strength ' + fmtNum(m.strength == null ? 1 : m.strength, 2) + '</span>' +
          (m.redacted ? '<span class="badge b-red">redacted</span>' : '') +
        '</div>' +
        '<div class="kv">' +
          '<div class="kv-k">ID</div><div class="mono small">' + esc(m.id) + '</div>' +
          '<div class="kv-k">Scope</div><div class="mono small">' + esc(JSON.stringify(m.scope || {})) + '</div>' +
          '<div class="kv-k">Provenance</div><div class="small">' + esc(JSON.stringify(m.provenance || {})) + '</div>' +
          '<div class="kv-k">Created</div><div class="small">' + esc(fmtDate(m.createdAt)) + '</div>' +
          '<div class="kv-k">Updated</div><div class="small">' + esc(fmtDate(m.updatedAt)) + '</div>' +
          '<div class="kv-k">Valid From</div><div class="small">' + esc(fmtDate(m.validFrom)) + '</div>' +
          (m.validUntil ? '<div class="kv-k">Valid Until</div><div class="small">' + esc(fmtDate(m.validUntil)) + '</div>' : '') +
          (m.expiresAt ? '<div class="kv-k">TTL Expires</div><div class="small">' + esc(fmtDate(m.expiresAt)) + '</div>' : '') +
          (m.supersedes ? '<div class="kv-k">Supersedes</div><div class="mono small">' + esc(m.supersedes) + '</div>' : '') +
          (m.supersededBy ? '<div class="kv-k">Superseded By</div><div class="mono small">' + esc(m.supersededBy) + '</div>' : '') +
        '</div>' +
        relHtml +
        conflictsHtml +
        '<div style="margin-top:12px;border-top:1px solid var(--border);padding-top:10px;">' +
          '<div class="field"><label for="edit-content">Update content (creates v' + ((m.version || 1) + 1) + ')</label>' +
          '<textarea class="textarea" id="edit-content" style="min-height:54px;">' + esc(m.content) + '</textarea></div>' +
          '<div class="toolbar" style="margin-top:8px;">' +
            '<button class="btn sm primary" onclick="updateMem(\\'' + esc(m.id) + '\\')">Save Update</button>' +
            '<button class="btn sm" onclick="archiveMem(\\'' + esc(m.id) + '\\')">Archive</button>' +
            '<button class="btn sm danger" onclick="forgetMem(\\'' + esc(m.id) + '\\')">Forget</button>' +
          '</div>' +
          '<div class="toolbar" style="margin-top:8px;">' +
            '<input class="input mono" id="sup-target" placeholder="Replacement memory ID" style="flex:1;" />' +
            '<button class="btn sm" onclick="supersedeMem(\\'' + esc(m.id) + '\\')">Mark Superseded</button>' +
          '</div>' +
        '</div>';
    } else if (state.memTab === 'timeline') {
      var hist = m.history || [];
      var timeTravel = '<div style="margin-bottom:10px;padding:8px;border:1px solid var(--border);border-radius:4px;background:var(--bg-panel-deep);">' +
        '<div class="field-row">' +
          '<div class="field" style="flex:1;"><label for="tt-iso">Time Travel (ISO timestamp)</label>' +
          '<input class="input mono" id="tt-iso" value="' + esc(new Date(m.updatedAt).toISOString()) + '" /></div>' +
          '<button class="btn sm primary" onclick="timeTravelMem(\\'' + esc(m.id) + '\\')">Inspect at time</button>' +
        '</div>' +
        '<div id="tt-out" class="small" style="margin-top:6px;"></div></div>';
      if (!hist.length) {
        body = timeTravel + '<div class="empty">No history entries recorded.</div>';
      } else {
        body = timeTravel + '<div class="timeline">' + hist.map(function (h) {
          var dc = h.event === 'conflicted' ? 'amber' : (h.event === 'superseded' || h.event === 'archived') ? 'red' : h.event === 'resolved' || h.event === 'created' ? 'green' : '';
          var trans = (h.fromStatus && h.toStatus) ? ' <span class="badge b-gray">' + esc(h.fromStatus) + ' &rarr; ' + esc(h.toStatus) + '</span>' : '';
          return '<div class="tl-item"><span class="tl-dot ' + dc + '"></span>' +
            '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
              '<span><span class="badge b-blue">' + esc(h.event) + '</span>' + trans + ' <span class="mono small dim">v' + (h.version || 1) + '</span></span>' +
              '<span class="small muted">' + esc(fmtDate(h.at)) + '</span>' +
            '</div>' +
            '<div style="margin-top:4px;">' + esc(h.reason) + '</div>' +
            (h.previousContent ? '<div class="small mono" style="color:var(--red);margin-top:3px;">- ' + esc(h.previousContent) + '</div>' : '') +
            (h.nextContent ? '<div class="small mono" style="color:var(--green);margin-top:2px;">+ ' + esc(h.nextContent) + '</div>' : '') +
            (h.relatedMemoryId ? '<div class="small mono muted" style="margin-top:3px;">related: ' + esc(h.relatedMemoryId) + '</div>' : '') +
          '</div>';
        }).join('') + '</div>';
      }
    } else if (state.memTab === 'traces') {
      if (!traces.length) {
        body = '<div class="empty">No persisted traces reference this memory ID yet.</div>';
      } else {
        body = traces.map(function (t) {
          return '<div style="border:1px solid var(--border);border-radius:4px;padding:9px;margin-bottom:8px;background:var(--bg-panel-deep);">' +
            '<div style="display:flex;justify-content:space-between;gap:6px;">' +
              '<span><span class="badge b-purple">' + esc(t.kind) + '</span> <span class="mono small dim">' + esc(t.correlationId || t.id) + '</span></span>' +
              '<span class="small mono muted">' + fmtNum(t.durationMs, 2) + ' ms</span>' +
            '</div>' +
            '<div class="small" style="margin-top:4px;">' + esc(t.summary) + '</div>' +
            jsonBlock(t.payload, 'Payload JSON') +
          '</div>';
        }).join('');
      }
    } else {
      body = '<div class="toolbar" style="margin-bottom:6px;"><button class="btn sm" onclick="copyRaw(' + idx + ')">Copy JSON</button></div>' +
        '<pre class="pre-json">' + esc(JSON.stringify(m, null, 2)) + '</pre>';
    }

    el('mem-detail').innerHTML = tabsHtml + body;
    el('mem-detail').querySelectorAll('button[data-mtab]').forEach(function (b) {
      b.onclick = function () {
        state.memTab = b.getAttribute('data-mtab');
        renderMemoryDetail(m, traces);
      };
    });
  }

  window.timeTravelMem = async function (id) {
    var ts = el('tt-iso') ? el('tt-iso').value.trim() : '';
    if (!ts) { toast('Enter ISO timestamp', true); return; }
    try {
      var snap = await api('/api/memories/' + encodeURIComponent(id) + '/at?timestamp=' + encodeURIComponent(ts));
      el('tt-out').innerHTML = snap.content
        ? '<span class="badge b-green">v' + esc(snap.version || 1) + '</span> <span class="badge b-blue">' + esc(snap.status || 'active') + '</span> <span class="mono">' + esc(snap.content) + '</span>'
        : '<span class="dim">Memory did not exist yet at that timestamp.</span>';
    } catch (e) { toast(e.message, true); }
  };

  window.updateMem = async function (id) {
    try {
      await api('/api/memories/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: JSON.stringify({ content: el('edit-content').value })
      });
      toast('Memory updated');
      loadMemories();
    } catch (e) { toast(e.message, true); }
  };

  window.archiveMem = async function (id) {
    try {
      await api('/api/memories/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: JSON.stringify({ action: 'archive' })
      });
      toast('Memory archived');
      loadMemories();
    } catch (e) { toast(e.message, true); }
  };

  window.forgetMem = async function (id) {
    try {
      await api('/api/memories/' + encodeURIComponent(id), { method: 'DELETE' });
      state.selectedMemId = null;
      el('mem-detail').innerHTML = '<div class="empty">Memory forgotten and removed from storage.</div>';
      toast('Memory deleted');
      loadMemories();
    } catch (e) { toast(e.message, true); }
  };

  window.supersedeMem = async function (oldId) {
    var newId = el('sup-target').value.trim();
    if (!newId) { toast('Enter replacement memory ID', true); return; }
    try {
      await api('/api/lifecycle/supersede', {
        method: 'POST',
        body: JSON.stringify({ oldId: oldId, newId: newId })
      });
      toast('Superseded ' + oldId);
      loadMemories();
    } catch (e) { toast(e.message, true); }
  };

  window.resolveConflict = async function (keepId, otherId, mode) {
    try {
      await api('/api/lifecycle/resolve-conflict', {
        method: 'POST',
        body: JSON.stringify({ keepId: keepId, otherId: otherId, mode: mode })
      });
      toast('Conflict resolved (' + mode + ')');
      loadMemories();
    } catch (e) { toast(e.message, true); }
  };

  async function runMaint(kind, dryRun) {
    try {
      var res = await api('/api/lifecycle/' + kind, {
        method: 'POST',
        body: JSON.stringify({ scope: getScope(), dryRun: dryRun })
      });
      var box = el('mem-maint-out');
      box.style.display = 'block';
      box.innerHTML = '<div class="card-head"><div class="card-title">' + esc(kind.toUpperCase()) + ' (' + (dryRun ? 'Dry Run Preview' : 'Applied') + ')</div>' +
        '<button class="btn sm" onclick="document.getElementById(\\'mem-maint-out\\').style.display=\\'none\\'">Dismiss</button></div>' +
        '<pre class="pre-json">' + esc(JSON.stringify(res, null, 2)) + '</pre>';
      if (!dryRun) loadMemories();
    } catch (e) { toast(e.message, true); }
  }

  // FORMATION
  async function runFormation() {
    var content = el('form-input').value.trim();
    if (!content) { toast('Enter an interaction message', true); return; }
    try {
      var ttlVal = el('form-ttl').value ? Number(el('form-ttl').value) : undefined;
      var res = await api('/api/memories', {
        method: 'POST',
        body: JSON.stringify({
          content: content,
          scope: getScope(),
          source: el('form-source').value.trim() || 'studio',
          correlationId: el('form-corr').value.trim() || undefined,
          idempotencyKey: el('form-idem').value.trim() || undefined,
          ttlMs: ttlVal
        })
      });
      renderFormationTrace(res.trace, el('form-result'));
      toast('Formed ' + res.trace.acceptedCount + ' / skipped ' + res.trace.skippedCount);
      loadFormationHistory();
    } catch (e) { toast(e.message, true); }
  }

  function renderPipelineStrip(stages) {
    if (!stages || !stages.length) return '';
    return '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 10px;">' +
      stages.map(function (st, i) {
        return '<div style="padding:5px 8px;border:1px solid ' + (st.error ? 'var(--red)' : 'var(--border)') + ';background:var(--bg-panel-deep);border-radius:4px;font-size:11px;" title="' + esc(st.summary || '') + '">' +
          '<span class="mono dim">' + (i + 1) + '.</span> <b>' + esc(st.name) + '</b> ' +
          '<span class="mono muted">' + st.inputCount + '&rarr;' + st.outputCount + '</span> ' +
          '<span class="mono dim">' + fmtNum(st.durationMs, 1) + 'ms</span>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  function renderFormationTrace(tr, target) {
    var cands = tr.candidates || [];
    target.innerHTML = '<div class="card card-bp">' +
      '<div class="card-head">' +
        '<div class="card-title"><span class="card-dot"></span>FormationTrace &middot; ' + cands.length + ' candidate(s)</div>' +
        '<span class="mono small muted">' + fmtNum(tr.durationMs, 2) + ' ms</span>' +
      '</div>' +
      renderPipelineStrip(tr.stages) +
      '<div class="small muted" style="margin-bottom:8px;">Input: <span class="mono">' + esc(tr.input) + '</span></div>' +
      '<div class="toolbar" style="margin-bottom:10px;">' +
        '<span class="badge b-green">accepted ' + tr.acceptedCount + '</span>' +
        '<span class="badge b-gray">skipped ' + tr.skippedCount + '</span>' +
      '</div>' +
      cands.map(function (c) {
        var bCls = c.decision === 'store' ? 'b-green' : (c.lifecycleEvent === 'reinforced' ? 'b-cyan' : 'b-gray');
        return '<div style="border:1px solid var(--border);border-left:3px solid ' + (c.decision === 'store' ? 'var(--green)' : 'var(--border-strong)') + ';border-radius:4px;padding:10px;margin-bottom:8px;background:var(--bg-panel-deep);">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
            '<span style="font-weight:500;">' + esc(c.content) + '</span>' +
            '<span class="toolbar">' +
              '<span class="badge ' + bCls + '">' + esc(c.decision.toUpperCase()) + '</span>' +
              (c.lifecycleEvent ? '<span class="badge b-purple">' + esc(c.lifecycleEvent) + '</span>' : '') +
              (c.type ? '<span class="badge b-blue">' + esc(c.type) + '</span>' : '') +
            '</span>' +
          '</div>' +
          '<div class="small muted" style="margin-top:4px;">Reason: ' + esc(c.reason) + '</div>' +
          (c.importance != null ? bar('importance', c.importance, 1, 'amber') : '') +
          (c.confidence != null ? bar('confidence', c.confidence, 1, 'cyan') : '') +
          (c.memoryId ? '<div class="mono small dim" style="margin-top:4px;">memoryId: ' + esc(c.memoryId) + '</div>' : '') +
          (c.duplicateOfMemoryId ? '<div class="mono small dim" style="margin-top:2px;">duplicateOf: ' + esc(c.duplicateOfMemoryId) + '</div>' : '') +
          (c.conflictWithMemoryIds && c.conflictWithMemoryIds.length ? '<div class="mono small" style="color:var(--amber);margin-top:2px;">conflicts: ' + esc(c.conflictWithMemoryIds.join(', ')) + '</div>' : '') +
        '</div>';
      }).join('') +
      jsonBlock(tr, 'Full FormationTrace JSON') +
    '</div>';
  }

  async function loadFormationHistory() {
    try {
      var res = await api('/api/traces?kind=formation&limit=15');
      var list = res.traces || [];
      if (!list.length) {
        el('form-history').innerHTML = '<div class="empty">No formation traces persisted yet.</div>';
        return;
      }
      el('form-history').innerHTML = list.map(function (t) {
        return '<div style="border-bottom:1px solid var(--border);padding:8px 0;">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
            '<span>' + esc(t.summary) + ' <span class="mono small dim">' + esc(t.correlationId || '') + '</span></span>' +
            '<span class="mono small muted">' + fmtNum(t.durationMs, 2) + ' ms &middot; ' + esc(fmtDate(t.timestamp)) + '</span>' +
          '</div>' +
          jsonBlock(t.payload, 'Inspect trace') +
        '</div>';
      }).join('');
    } catch (e) { toast(e.message, true); }
  }

  // RETRIEVAL
  async function runRecall() {
    var query = el('ret-query').value.trim();
    if (!query) { toast('Enter a query', true); return; }
    try {
      var res = await api('/api/recall', {
        method: 'POST',
        body: JSON.stringify({
          query: query,
          scope: getScope(),
          strategy: el('ret-strategy').value,
          limit: Number(el('ret-limit').value) || 5,
          asOf: el('ret-asof').value.trim() || undefined,
          correlationId: el('ret-corr').value.trim() || undefined
        })
      });
      var tr = res.trace;
      var st = tr.stageSummary || { total: tr.candidateCount, temporallyValid: tr.candidateCount, active: tr.candidateCount, selected: tr.selectedCount };
      var funnel = '<div class="funnel" style="margin-bottom:12px;">' +
        fStep('Total', st.total) + '<div class="funnel-arrow">&rarr;</div>' +
        fStep('Temp. Valid', st.temporallyValid) + '<div class="funnel-arrow">&rarr;</div>' +
        fStep('Active', st.active) + '<div class="funnel-arrow">&rarr;</div>' +
        fStep('Selected', st.selected) + '</div>';

      var legend = '<div class="mix-legend">' +
        '<span><i class="mix-swatch mix-sem"></i>Semantic</span>' +
        '<span><i class="mix-swatch mix-lex"></i>Lexical</span>' +
        '<span><i class="mix-swatch mix-imp"></i>Importance</span>' +
        '<span><i class="mix-swatch mix-rec"></i>Recency</span>' +
        '<span><i class="mix-swatch mix-conf"></i>Confidence</span>' +
      '</div>';

      var cards = (tr.candidates || []).map(function (c) {
        var sem = c.semanticScore || 0;
        var lex = c.relevanceScore || 0;
        var imp = c.importanceScore || 0;
        var rec = c.recencyScore || 0;
        var conf = c.confidenceScore || 0;
        var sum = Math.max(0.01, sem + lex + imp + rec + conf);
        var mixBar = '<div class="mix-track">' +
          '<span class="mix-seg mix-sem" style="width:' + ((sem / sum) * 100).toFixed(1) + '%"></span>' +
          '<span class="mix-seg mix-lex" style="width:' + ((lex / sum) * 100).toFixed(1) + '%"></span>' +
          '<span class="mix-seg mix-imp" style="width:' + ((imp / sum) * 100).toFixed(1) + '%"></span>' +
          '<span class="mix-seg mix-rec" style="width:' + ((rec / sum) * 100).toFixed(1) + '%"></span>' +
          '<span class="mix-seg mix-conf" style="width:' + ((conf / sum) * 100).toFixed(1) + '%"></span>' +
        '</div>';

        var delta = (c.preRerankRank != null && c.rank != null) ? (c.preRerankRank - c.rank) : 0;
        var deltaBadge = delta > 0 ? '<span class="badge b-green">&uarr; +' + delta + ' from #' + c.preRerankRank + '</span>'
          : delta < 0 ? '<span class="badge b-amber">&darr; ' + delta + ' from #' + c.preRerankRank + '</span>' : '';
        return '<div class="card" style="margin-bottom:10px;border-left:3px solid ' + (c.selected ? 'var(--green)' : 'var(--border-strong)') + ';">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">' +
            '<div><span class="mono" style="font-weight:700;color:var(--pin);margin-right:7px;">#' + (c.rank || '—') + '</span>' +
              '<span style="font-weight:500;">' + esc(c.content || c.memoryId) + '</span></div>' +
            '<div class="toolbar">' +
              (c.selected ? '<span class="badge b-green">SELECTED</span>' : '<span class="badge b-gray">REJECTED</span>') +
              deltaBadge +
              '<span class="mono badge b-blue">final ' + fmtNum(c.finalScore, 3) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="small muted" style="margin-bottom:4px;">' + esc(c.reason || '') + ' &middot; <span class="mono">' + esc(c.memoryId) + '</span>' +
            (c.status ? ' &middot; ' + statusBadge(c.status) : '') + '</div>' +
          mixBar +
          '<div class="grid-2">' +
            '<div>' +
              bar('semantic', sem, 1, 'cyan') +
              bar('lexical', lex, 1, '') +
              bar('importance', imp, 1, 'amber') +
              bar('recency', rec, 1, 'green') +
            '</div>' +
            '<div>' +
              bar('confidence', conf, 1, 'purple') +
              bar('reinforcement', c.reinforcementScore || 0, 1, 'cyan') +
              bar('strength', c.strengthScore == null ? 1 : c.strengthScore, 1, 'green') +
              bar('rerank Δ', Math.abs(c.rerankAdjustment || 0), 0.3, (c.rerankAdjustment || 0) < 0 ? 'red' : 'green', ((c.rerankAdjustment || 0) >= 0 ? '+' : '') + fmtNum(c.rerankAdjustment || 0, 3)) +
            '</div>' +
          '</div>' +
          (c.rerankReasons && c.rerankReasons.length ? '<div class="small mono dim" style="margin-top:6px;">rerank: ' + esc(c.rerankReasons.join(' | ')) + '</div>' : '') +
          '<details><summary>Why did Cortex ' + (c.selected ? 'retrieve' : 'reject') + ' this memory?</summary>' +
            '<div class="kv small" style="margin-top:6px;padding:8px;background:var(--bg-panel-deep);border:1px solid var(--border);border-radius:4px;">' +
              '<div class="kv-k">Strategy</div><div class="mono">' + esc(c.strategy || tr.strategy || 'hybrid') + '</div>' +
              '<div class="kv-k">Decision</div><div>' + (c.selected ? 'SELECTED' : 'REJECTED') + ' — ' + esc(c.reason || '') + '</div>' +
              '<div class="kv-k">Scores</div><div class="mono">sem=' + fmtNum(sem, 3) + ' bm25/lex=' + fmtNum(lex, 3) + ' rec=' + fmtNum(rec, 3) + ' imp=' + fmtNum(imp, 3) + ' rerank=' + fmtNum(c.rerankScore == null ? c.finalScore : c.rerankScore, 3) + ' final=' + fmtNum(c.finalScore, 3) + '</div>' +
            '</div></details>' +
        '</div>';
      }).join('');

      el('ret-result').innerHTML = '<div class="card card-bp" style="margin-bottom:10px;">' +
        '<div class="card-head"><div class="card-title"><span class="card-dot"></span>RetrievalTrace (' + esc(tr.strategy || 'hybrid') + ')</div>' +
          '<span class="mono small muted">' + fmtNum(tr.durationMs, 2) + ' ms</span></div>' +
        (tr.processedQuery && tr.processedQuery !== tr.originalQuery
          ? '<div class="small muted" style="margin-bottom:6px;">Query: <span class="mono">' + esc(tr.originalQuery || tr.query) + '</span> &rarr; Processed: <span class="mono">' + esc(tr.processedQuery) + '</span></div>'
          : '') +
        renderPipelineStrip(tr.stages) +
        funnel + legend +
        jsonBlock(tr, 'Full RetrievalTrace JSON') +
      '</div>' + (cards || '<div class="empty">No candidate memories matched this scope.</div>');
    } catch (e) { toast(e.message, true); }
  }

  function fStep(label, val) {
    return '<div class="funnel-step"><div class="kpi-label">' + esc(label) + '</div><div class="num">' + esc(val) + '</div></div>';
  }

  // CONTEXT
  async function runContext() {
    var query = el('ctx-query').value.trim();
    if (!query) { toast('Enter a query', true); return; }
    try {
      var res = await api('/api/context', {
        method: 'POST',
        body: JSON.stringify({
          query: query,
          scope: getScope(),
          tokenBudget: Number(el('ctx-budget').value) || 96,
          maxMemories: Number(el('ctx-max').value) || 5,
          strategy: el('ctx-strategy').value,
          deduplicate: el('ctx-dedup').checked,
          compress: el('ctx-compress').checked,
          systemPrompt: el('ctx-sys').value,
          ragSnippet: el('ctx-rag').value,
          toolSnippet: el('ctx-tool').value,
          correlationId: el('ctx-corr').value.trim() || undefined
        })
      });
      var fn = res.funnel;
      var ce = res.assembled.trace;
      var pct = Math.min(100, Math.round((ce.tokensUsed / Math.max(1, ce.tokenBudget)) * 100));
      var funnel = '<div class="funnel">' +
        fStep('Available', fn.availableCount) + '<div class="funnel-arrow">&rarr;</div>' +
        fStep('Retrieved', fn.retrievedCount) + '<div class="funnel-arrow">&rarr;</div>' +
        fStep('Selected', fn.selectedCount) + '<div class="funnel-arrow">&rarr;</div>' +
        fStep('Compressed', ce.compressedCount) + '<div class="funnel-arrow">&rarr;</div>' +
        fStep('Injected', ce.includedCount) + '</div>';

      var itemsHtml = (ce.items || []).map(function (it) {
        return '<div style="border:1px solid var(--border);border-radius:4px;padding:9px 11px;margin-bottom:8px;background:var(--bg-panel-deep);border-left:3px solid ' + (it.included ? 'var(--green)' : 'var(--red)') + ';">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
            '<span class="toolbar"><span class="badge b-cyan">' + esc(it.sourceKind) + '</span><strong>' + esc(it.label) + '</strong></span>' +
            '<span class="toolbar">' +
              (it.included ? '<span class="badge b-green">INCLUDED</span>' : '<span class="badge b-red">DROPPED</span>') +
              (it.compressed ? '<span class="badge b-amber">COMPRESSED</span>' : '') +
              (it.duplicateOfId ? '<span class="badge b-purple">DUP</span>' : '') +
              '<span class="mono small">' + it.originalTokens + ' &rarr; ' + it.tokens + ' tok</span>' +
            '</span>' +
          '</div>' +
          '<div class="small muted" style="margin-top:4px;">' + esc(it.reason) + '</div>' +
          '<div class="small mono" style="margin-top:4px;">' + esc(it.renderedContent) + '</div>' +
          (it.compressed ? jsonBlock({ original: it.originalContent, compressed: it.renderedContent }, 'Compare before/after') : '') +
        '</div>';
      }).join('');

      el('ctx-result').innerHTML =
        '<div class="card card-bp" style="margin-bottom:10px;">' +
          '<div class="card-head"><div class="card-title"><span class="card-dot"></span>Context Funnel &amp; Token Budget</div>' +
            '<span class="mono small">' + ce.tokensUsed + ' / ' + ce.tokenBudget + ' tok used &middot; saved ' + ce.tokensSaved + ' tok &middot; deduped ' + ce.deduplicatedCount + '</span></div>' +
          '<div class="dist-layout">' +
            ringSvg([{ val: ce.tokensUsed, color: ce.tokensUsed > ce.tokenBudget ? 'var(--red)' : 'var(--green)' }], Math.max(ce.tokenBudget, ce.tokensUsed, 1), pct + '%', 'budget') +
            '<div style="width:100%;">' + funnel + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="card"><div class="card-head"><div class="card-title"><span class="card-dot"></span>Final Model Prompt</div><button class="btn sm" onclick="copyPrompt()">Copy</button></div>' +
            '<pre class="pre-json" id="ctx-prompt-pre">' + esc(res.assembled.prompt || '(empty prompt)') + '</pre>' +
            jsonBlock(ce, 'ContextEngineTrace JSON') + '</div>' +
          '<div class="card"><div class="card-head"><div class="card-title"><span class="card-dot"></span>Per-Item Decisions (' + ce.totalItems + ')</div></div>' + itemsHtml + '</div>' +
        '</div>';
    } catch (e) { toast(e.message, true); }
  }

  // REQUEST TRACES
  function renderRequestList() {
    var filter = (el('req-filter') ? el('req-filter').value.trim().toLowerCase() : '');
    var errsOnly = el('req-errors-only') ? el('req-errors-only').checked : false;
    var filtered = state.requests.filter(function (r) {
      if (errsOnly && !r.hasError) return false;
      if (filter && String(r.correlationId || '').toLowerCase().indexOf(filter) < 0) return false;
      return true;
    });
    if (el('req-count')) el('req-count').textContent = filtered.length + ' / ' + state.requests.length;

    if (!filtered.length) {
      el('req-list').innerHTML = '<div class="empty" style="border:none;">No matching requests.</div>';
      return;
    }
    if (!state.selectedReqId || !filtered.some(function (r) { return r.correlationId === state.selectedReqId; })) {
      state.selectedReqId = filtered[0].correlationId;
      state.selectedStageIdx = 0;
    }
    el('req-list').innerHTML = filtered.map(function (r) {
      var act = r.correlationId === state.selectedReqId ? ' active' : '';
      return '<div class="req-item' + act + '" data-rid="' + esc(r.correlationId) + '">' +
        '<div style="display:flex;justify-content:space-between;gap:6px;">' +
          '<span class="mono small" style="font-weight:600;">' + esc(r.correlationId) + '</span>' +
          '<span class="mono small dim">' + fmtNum(r.totalDurationMs, 1) + 'ms</span>' +
        '</div>' +
        '<div style="margin-top:5px;display:flex;gap:4px;flex-wrap:wrap;">' +
          r.stages.map(function (s) { return '<span class="badge ' + (s.error ? 'b-red' : 'b-gray') + '">' + esc(s.stage) + '</span>'; }).join('') +
        '</div>' +
        '<div class="small dim" style="margin-top:4px;">' + esc(fmtDate(r.startedAt)) + '</div>' +
      '</div>';
    }).join('');
    el('req-list').querySelectorAll('[data-rid]').forEach(function (node) {
      node.onclick = function () {
        state.selectedReqId = node.getAttribute('data-rid');
        state.selectedStageIdx = 0;
        renderRequestList();
        var sel = state.requests.find(function (r) { return r.correlationId === state.selectedReqId; });
        if (sel) renderRequestDetail(sel);
      };
    });
    var selected = filtered.find(function (r) { return r.correlationId === state.selectedReqId; });
    if (selected) renderRequestDetail(selected);
  }

  async function loadRequests() {
    try {
      var res = await api('/api/requests?limit=40');
      state.requests = res.requests || [];
      if (!state.requests.length) {
        if (el('req-count')) el('req-count').textContent = '0';
        el('req-list').innerHTML = '<div class="empty" style="border:none;">No traces recorded yet.</div>';
        el('req-detail').innerHTML = '<div class="empty">Run remember(), recall(), Context Assemble, or Seed Demo to inspect a full request pipeline.</div>';
        return;
      }
      renderRequestList();
    } catch (e) { toast(e.message, true); }
  }

  function renderRequestDetail(req) {
    var stagesByName = {};
    req.stages.forEach(function (s, idx) {
      if (!stagesByName[s.stage]) stagesByName[s.stage] = [];
      stagesByName[s.stage].push({ s: s, idx: idx });
    });
    var activeStage = req.stages[state.selectedStageIdx] || req.stages[0];

    var pipeHtml = '<div class="pipeline">' + ALL_STAGES.map(function (name, i) {
      var hits = stagesByName[name] || [];
      var hasErr = hits.some(function (h) { return Boolean(h.s.error); });
      var isAct = activeStage && activeStage.stage === name;
      var cls = 'stage-node' + (hits.length === 0 ? ' dimmed' : '') + (isAct ? ' active' : '') + (hasErr ? ' err' : '');
      var totalMs = hits.reduce(function (sum, h) { return sum + (h.s.durationMs || 0); }, 0);
      return (i > 0 ? '<span class="funnel-arrow">&rarr;</span>' : '') +
        '<button class="' + cls + '" data-stage-name="' + esc(name) + '"' + (hits.length === 0 ? ' disabled' : '') + '>' +
          '<div style="font-weight:600;font-size:12px;">' + esc(name) + '</div>' +
          '<div class="mono small dim">' + (hits.length ? hits.length + ' evt &middot; ' + fmtNum(totalMs, 1) + 'ms' : 'skipped') + '</div>' +
        '</button>';
    }).join('') + '</div>';

    // Real proportional Gantt waterfall across all recorded stages in this correlationId
    var totalSpan = Math.max(0.05, req.stages.reduce(function (sum, s) { return sum + Math.max(0.01, s.durationMs || 0); }, 0));
    var cursor = 0;
    var wfRows = req.stages.map(function (s, idx) {
      var dur = Math.max(0.01, s.durationMs || 0);
      var leftPct = (cursor / totalSpan) * 100;
      var widthPct = Math.max(3.5, (dur / totalSpan) * 100);
      cursor += dur;
      var sc = stageClass(s.stage, Boolean(s.error));
      return '<div class="wf-row' + (idx === state.selectedStageIdx ? ' active' : '') + '" data-sidx="' + idx + '">' +
        '<span class="wf-label"><i class="wf-swatch ' + sc + '"></i><span>' + esc(s.stage) + '</span></span>' +
        '<div class="wf-track"><div class="wf-bar ' + sc + '" style="left:' + Math.min(96.5, leftPct).toFixed(1) + '%;width:' + Math.min(100 - Math.min(96.5, leftPct), widthPct).toFixed(1) + '%;"></div></div>' +
        '<span class="wf-ms">' + fmtNum(s.durationMs, 2) + ' ms</span>' +
      '</div>';
    }).join('');

    var waterfallHtml = '<div class="waterfall">' +
      '<div class="wf-header"><span>Stage / Span</span><span>Relative Execution Waterfall (' + fmtNum(req.totalDurationMs, 2) + ' ms total)</span><span style="text-align:right;">Duration</span></div>' +
      wfRows +
    '</div>';

    var canReplay = activeStage && (activeStage.kind === 'retrieval' || activeStage.kind === 'formation') && activeStage.id;
    var replayLineageBadge = activeStage && activeStage.parentTraceId
      ? '<span class="badge b-purple">replay of ' + esc(activeStage.parentTraceId) + '</span>'
      : '';
    var detailPane = activeStage ? (
      '<div style="margin-top:12px;border:1px solid var(--border-strong);border-radius:4px;padding:12px;background:var(--bg-panel-deep);">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">' +
          '<span class="toolbar"><span class="badge b-blue">' + esc(activeStage.stage) + '</span><span class="badge b-purple">' + esc(activeStage.kind) + '</span>' +
          replayLineageBadge +
          (activeStage.replayMode ? '<span class="badge b-amber">current_state replay</span>' : '') +
          (activeStage.error ? '<span class="badge b-red">ERROR</span>' : '<span class="badge b-green">OK</span>') + '</span>' +
          '<span class="toolbar">' +
            '<span class="mono small muted">' + fmtNum(activeStage.durationMs, 2) + ' ms &middot; ' + esc(new Date(activeStage.timestamp).toLocaleTimeString()) + '</span>' +
            (canReplay ? '<button class="btn sm primary" id="btn-span-replay">Replay</button>' : '') +
          '</span>' +
        '</div>' +
        '<div style="margin-top:6px;font-weight:500;">' + esc(activeStage.summary) + '</div>' +
        (activeStage.configurationSnapshot
          ? '<div class="mono small dim" style="margin-top:4px;">Config snapshot: ' + esc(JSON.stringify(activeStage.configurationSnapshot)) + '</div>'
          : '') +
        (activeStage.error ? '<div class="small" style="color:var(--red);margin-top:4px;">' + esc(activeStage.error) + '</div>' : '') +
        '<pre class="pre-json" style="margin-top:8px;">' + esc(JSON.stringify(activeStage.payload, null, 2)) + '</pre>' +
      '</div>' +
      (canReplay ? '<div id="trace-replay-drawer" style="margin-top:12px;"></div>' : '')
    ) : '';

    el('req-detail').innerHTML =
      '<div class="card-head"><div><div class="card-title mono"><span class="card-dot"></span>' + esc(req.correlationId) +
        ' <button class="btn sm" style="padding:2px 6px;font-size:10px;" onclick="copyCid(\\'' + esc(req.correlationId) + '\\')">Copy ID</button></div>' +
        '<div class="small muted" style="margin-top:2px;">' + req.stages.length + ' span(s) &middot; total ' + fmtNum(req.totalDurationMs, 2) + ' ms &middot; scope ' + esc(JSON.stringify(req.scope || {})) + '</div></div>' +
        (req.hasError ? '<span class="badge b-red">HAS ERROR</span>' : '<span class="badge b-green">OK</span>') +
      '</div>' +
      pipeHtml +
      waterfallHtml +
      detailPane;

    el('req-detail').querySelectorAll('button[data-stage-name]').forEach(function (b) {
      b.onclick = function () {
        var name = b.getAttribute('data-stage-name');
        var first = req.stages.findIndex(function (s) { return s.stage === name; });
        if (first >= 0) { state.selectedStageIdx = first; renderRequestDetail(req); }
      };
    });
    el('req-detail').querySelectorAll('[data-sidx]').forEach(function (box) {
      box.onclick = function () {
        state.selectedStageIdx = Number(box.getAttribute('data-sidx'));
        renderRequestDetail(req);
      };
    });
    var btnRep = el('btn-span-replay');
    if (btnRep && activeStage) {
      btnRep.onclick = function () { openTraceReplay(activeStage); };
    }
  }

  async function loadRawTraces() {
    try {
      var kind = el('raw-kind').value;
      var corr = el('raw-corr').value.trim();
      var p = new URLSearchParams();
      if (kind) p.set('kind', kind);
      if (corr) p.set('correlationId', corr);
      var res = await api('/api/traces?' + p.toString());
      var list = res.traces || [];
      if (!list.length) {
        el('raw-list').innerHTML = '<div class="empty">No matching raw traces.</div>';
        return;
      }
      el('raw-list').innerHTML = list.map(function (t) {
        return '<div class="card" style="margin-bottom:8px;">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
            '<span class="toolbar"><span class="badge b-purple">' + esc(t.kind) + '</span><span class="mono small dim">' + esc(t.correlationId || t.id) + '</span></span>' +
            '<span class="mono small muted">' + fmtNum(t.durationMs, 2) + ' ms &middot; ' + esc(fmtDate(t.timestamp)) + '</span>' +
          '</div>' +
          '<div style="margin-top:4px;">' + esc(t.summary) + '</div>' +
          jsonBlock(t.payload, 'Payload JSON') +
        '</div>';
      }).join('');
    } catch (e) { toast(e.message, true); }
  }

  // DIAGNOSTICS
  async function runDiagnose() {
    try {
      var res = await api('/api/diagnose', {
        method: 'POST',
        body: JSON.stringify({
          query: el('dg-query').value.trim(),
          expectedTerm: el('dg-term').value.trim(),
          scope: getScope(),
          limit: Number(el('dg-limit').value) || 5,
          tokenBudget: Number(el('dg-budget').value) || 80,
          modelOutput: el('dg-model').value.trim() || undefined
        })
      });
      var ok = res.failedStage === 'none';
      el('dg-result').innerHTML = '<div class="card card-bp">' +
        '<div class="card-head"><div class="card-title"><span class="card-dot"></span>' + (ok ? 'All inspected stages passed' : 'Root cause stage: ' + esc(res.failedStage.toUpperCase())) + '</div>' +
          '<span class="badge ' + (ok ? 'b-green' : 'b-red') + '">' + esc(res.failedStage) + '</span></div>' +
        '<div style="margin-bottom:10px;">' + esc(res.summary) + '</div>' +
        '<div style="border:1px solid var(--border);border-radius:4px;overflow:hidden;background:var(--bg-panel-deep);">' +
          (res.checks || []).map(function (c) {
            var bc = c.status === 'pass' ? 'b-green' : c.status === 'fail' ? 'b-red' : 'b-gray';
            return '<div class="diag-step"><span class="mono small" style="font-weight:600;">' + esc(c.stage) + '</span>' +
              '<span><span class="badge ' + bc + '">' + esc(c.status.toUpperCase()) + '</span></span>' +
              '<span class="small">' + esc(c.evidence) + '</span></div>';
          }).join('') +
        '</div>' +
        (res.suggestions && res.suggestions.length ? '<ul class="small" style="margin:10px 0 0;padding-left:18px;color:var(--text-muted);">' +
          res.suggestions.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '') +
        (res.matchedMemory ? jsonBlock(res.matchedMemory, 'Matched Memory JSON') : '') +
      '</div>';
    } catch (e) { toast(e.message, true); }
  }

  async function runEvals() {
    try {
      var res = await api('/api/evals', {
        method: 'POST',
        body: JSON.stringify({
          strategy: el('ev-strategy').value,
          enableReranking: el('ev-rerank').checked,
          deduplicate: el('ev-dedup').checked,
          compress: el('ev-compress').checked
        })
      });
      el('ev-result').innerHTML =
        '<div class="kpi-grid" style="margin-bottom:10px;">' +
          kpi('Passed', res.passed + ' / ' + res.total, Math.round(res.passRate * 100) + '% pass rate', res.passed === res.total ? 'var(--green)' : 'var(--amber)', res.passed === res.total ? 'var(--green)' : 'var(--amber)') +
          kpi('Failed', res.failed, res.config ? res.config.label : '', res.failed > 0 ? 'var(--red)' : 'var(--green)', res.failed > 0 ? 'var(--red)' : 'var(--green)') +
          kpi('Total Latency', fmtNum(res.durationMs, 1) + ' ms', 'Across ' + res.total + ' cases', null, 'var(--accent-2)') +
        '</div>' +
        '<div class="table-wrap"><table><thead><tr><th>Case</th><th>Category</th><th>Result</th><th>Expected</th><th>Actual</th></tr></thead><tbody>' +
        (res.results || []).map(function (r) {
          return '<tr><td><div style="font-weight:500;">' + esc(r.name || r.id) + '</div><div class="mono small dim">' + esc(r.id) + '</div></td>' +
            '<td><span class="badge b-gray">' + esc(r.category || 'core') + '</span></td>' +
            '<td><span class="badge ' + (r.passed ? 'b-green' : 'b-red') + '">' + (r.passed ? 'PASS' : 'FAIL') + '</span></td>' +
            '<td class="small mono">' + esc(r.expected || '') + '</td>' +
            '<td class="small mono">' + esc(r.actual || '') + (r.detail ? '<div class="dim">' + esc(r.detail) + '</div>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    } catch (e) { toast(e.message, true); }
  }

  async function runExperiments() {
    try {
      var rawDs = el('exp-dataset') ? el('exp-dataset').value.trim() : '';
      var payload = {};
      if (rawDs) {
        var parsed = JSON.parse(rawDs);
        if (!Array.isArray(parsed)) throw new Error('Custom dataset must be a JSON array.');
        payload.dataset = parsed;
        payload.name = 'Custom Studio Dataset';
      }
      var data = await api('/api/experiments', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      var rep = data.report;
      var reg = data.regression;
      el('exp-result').innerHTML =
        (reg ? '<div class="card" style="margin-bottom:10px;border-color:' + (reg.passed ? 'var(--green)' : 'var(--red)') + ';">' +
          '<span class="badge ' + (reg.passed ? 'b-green' : 'b-red') + '" style="margin-right:8px;">' + (reg.passed ? 'REGRESSION CHECK PASSED' : 'REGRESSION DETECTED') + '</span>' +
          '<span>' + esc(reg.reason) + '</span></div>' : '') +
        '<div class="table-wrap"><table><thead><tr><th>Variant</th><th>Strategy</th><th>P@K</th><th>R@K</th><th>MRR</th><th>Ctx Recall</th><th>Ctx Util</th><th>Tokens</th><th>Saved</th><th>Est. Cost</th><th>Latency</th></tr></thead><tbody>' +
        rep.variants.map(function (v) {
          var win = v.variant.id === rep.winnerId;
          return '<tr><td><strong>' + esc(v.variant.label) + '</strong>' + (win ? ' <span class="badge b-green">WINNER</span>' : '') + '</td>' +
            '<td class="mono small">' + esc(v.variant.strategy) + '</td>' +
            '<td class="mono">' + fmtNum(v.precisionAtK, 2) + '</td>' +
            '<td class="mono">' + fmtNum(v.recallAtK, 2) + '</td>' +
            '<td class="mono"><strong>' + fmtNum(v.mrr, 2) + '</strong></td>' +
            '<td class="mono">' + fmtNum(v.contextRecall, 2) + '</td>' +
            '<td class="mono">' + Math.round(v.contextUtilization * 100) + '%</td>' +
            '<td class="mono">' + v.totalTokensUsed + '</td>' +
            '<td class="mono">' + v.totalTokensSaved + '</td>' +
            '<td class="mono">$' + fmtNum(v.estimatedCostUsd, 5) + '</td>' +
            '<td class="mono">' + fmtNum(v.avgLatencyMs, 2) + ' ms</td></tr>';
        }).join('') + '</tbody></table></div>';
    } catch (e) { toast(e.message, true); }
  }

  // Event bindings
  document.querySelectorAll('.nav-btn').forEach(function (b) {
    b.onclick = function () { nav(b.dataset.view); };
  });
  el('btn-refresh').onclick = function () { nav(state.view); };
  el('btn-seed').onclick = async function () {
    try {
      var s = getScope();
      var res = await api('/api/seed', { method: 'POST', body: JSON.stringify({ scope: s }) });
      toast('Seeded ' + res.seeded + ' interactions (' + res.correlationId + ')');
      nav(state.view);
    } catch (e) { toast(e.message, true); }
  };
  el('btn-export').onclick = async function () {
    try {
      var data = await api('/api/export' + scopeQs());
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cortex-export.json';
      a.click();
      URL.revokeObjectURL(a.href);
      toast('Exported memories JSON');
    } catch (e) { toast(e.message, true); }
  };

  el('btn-mem-filter').onclick = loadMemories;
  el('mem-search').onkeydown = function (e) { if (e.key === 'Enter') loadMemories(); };
  el('btn-consolidate-dry').onclick = function () { runMaint('consolidate', true); };
  el('btn-consolidate-run').onclick = function () { runMaint('consolidate', false); };
  el('btn-decay-dry').onclick = function () { runMaint('decay', true); };
  el('btn-decay-run').onclick = function () { runMaint('decay', false); };

  el('btn-form-run').onclick = runFormation;
  el('btn-form-history').onclick = loadFormationHistory;
  el('btn-ret-run').onclick = runRecall;
  el('btn-ctx-run').onclick = runContext;

  el('req-filter').oninput = renderRequestList;
  el('req-errors-only').onchange = renderRequestList;

  el('btn-tr-mode-pipe').onclick = function () {
    el('tr-pipe-view').style.display = 'grid';
    el('tr-diff-view').style.display = 'none';
    el('tr-raw-view').style.display = 'none';
    el('btn-tr-mode-pipe').classList.add('active');
    el('btn-tr-mode-diff').classList.remove('active');
    el('btn-tr-mode-raw').classList.remove('active');
    loadRequests();
  };
  el('btn-tr-mode-diff').onclick = function () {
    el('tr-pipe-view').style.display = 'none';
    el('tr-diff-view').style.display = 'flex';
    el('tr-raw-view').style.display = 'none';
    el('btn-tr-mode-pipe').classList.remove('active');
    el('btn-tr-mode-diff').classList.add('active');
    el('btn-tr-mode-raw').classList.remove('active');
    populateDiffSelectors();
  };
  el('btn-tr-mode-raw').onclick = function () {
    el('tr-pipe-view').style.display = 'none';
    el('tr-diff-view').style.display = 'none';
    el('tr-raw-view').style.display = 'flex';
    el('btn-tr-mode-pipe').classList.remove('active');
    el('btn-tr-mode-diff').classList.remove('active');
    el('btn-tr-mode-raw').classList.add('active');
    loadRawTraces();
  };

  function populateDiffSelectors() {
    var opts = state.requests.map(function (r) {
      return '<option value="' + esc(r.correlationId) + '">' + esc(r.correlationId) + ' (' + fmtNum(r.totalDurationMs, 1) + ' ms)</option>';
    }).join('');
    el('diff-a').innerHTML = opts;
    el('diff-b').innerHTML = opts;
    if (state.requests.length >= 2) el('diff-b').selectedIndex = 1;
    if (state.requests.length >= 1) runDiff();
    else el('diff-result').innerHTML = '<div class="empty">Record at least two correlated requests to compare runs.</div>';
  }

  function runDiff() {
    var a = state.requests.find(function (r) { return r.correlationId === el('diff-a').value; });
    var b = state.requests.find(function (r) { return r.correlationId === el('diff-b').value; });
    if (!a || !b) {
      el('diff-result').innerHTML = '<div class="empty">Select two valid runs.</div>';
      return;
    }
    var dt = b.totalDurationMs - a.totalDurationMs;
    var stageTotals = function (req) {
      var map = {};
      (req.stages || []).forEach(function (s) {
        map[s.stage] = (map[s.stage] || 0) + (s.durationMs || 0);
      });
      return map;
    };
    var ma = stageTotals(a);
    var mb = stageTotals(b);
    var rows = ALL_STAGES.map(function (name) {
      var va = ma[name] || 0;
      var vb = mb[name] || 0;
      var delta = vb - va;
      var cls = delta > 0.5 ? 'b-amber' : delta < -0.5 ? 'b-green' : 'b-gray';
      return '<tr><td><strong>' + esc(name) + '</strong></td>' +
        '<td class="mono">' + fmtNum(va, 2) + ' ms</td>' +
        '<td class="mono">' + fmtNum(vb, 2) + ' ms</td>' +
        '<td><span class="badge ' + cls + '">' + (delta >= 0 ? '+' : '') + fmtNum(delta, 2) + ' ms</span></td></tr>';
    }).join('');
    el('diff-result').innerHTML =
      '<div class="kpi-grid" style="margin-bottom:10px;">' +
        kpi('Run A', fmtNum(a.totalDurationMs, 2) + ' ms', a.stages.length + ' span(s)', null, 'var(--accent-2)') +
        kpi('Run B', fmtNum(b.totalDurationMs, 2) + ' ms', b.stages.length + ' span(s)', null, 'var(--cyan)') +
        kpi('Delta (B - A)', (dt >= 0 ? '+' : '') + fmtNum(dt, 2) + ' ms', dt <= 0 ? 'Faster or equal' : 'Slower', dt <= 0 ? 'var(--green)' : 'var(--amber)', dt <= 0 ? 'var(--green)' : 'var(--amber)') +
      '</div>' +
      '<div class="table-wrap"><table><thead><tr><th>Stage</th><th>Run A</th><th>Run B</th><th>Delta</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  el('btn-diff-run').onclick = runDiff;

  async function loadConnectors(pingResults) {
    try {
      var data = await api('/api/connectors');
      var list = ['local', 'supermemory', 'mem0', 'openai', 'anthropic'];
      el('conn-grid').innerHTML = list.map(function (key) {
        var cfg = data[key] || {};
        var ping = pingResults ? pingResults[key] : null;
        var st = cfg.configured ? 'b-green' : 'b-gray';
        var stText = ping ? (ping.status + (ping.latencyMs != null ? ' · ' + ping.latencyMs + ' ms' : '')) : (cfg.configured ? 'configured' : 'unset');
        var sub = key === 'local' ? (cfg.dataPath || 'local-first') : (cfg.envVar || '');
        return '<div class="kpi" style="--kpi-accent:' + (cfg.configured ? 'var(--green)' : 'var(--border-strong)') + '">' +
          '<div class="kpi-label">' + esc(key) + '</div>' +
          '<div style="margin-top:6px;"><span class="badge ' + st + '">' + esc(stText) + '</span></div>' +
          '<div class="kpi-sub mono small" style="margin-top:6px;word-break:break-all;">' + esc(sub) + '</div>' +
          (cfg.baseUrl ? '<div class="small dim" style="margin-top:2px;">' + esc(cfg.baseUrl) + '</div>' : '') +
        '</div>';
      }).join('');
    } catch (e) { toast('Connectors failed: ' + e.message, true); }
  }
  el('btn-conn-ping').onclick = async function () {
    try {
      var ping = await api('/api/connectors/ping', { method: 'POST' });
      await loadConnectors(ping);
      toast('Pinged connectors');
    } catch (e) { toast(e.message, true); }
  };

  el('btn-import').onclick = function () { el('import-file').click(); };

  el('btn-strat-run').onclick = async function () {
    try {
      var res = await api('/api/strategies/run', {
        method: 'POST',
        body: JSON.stringify({
          query: el('st-query').value.trim(),
          scope: getScope(),
          search: el('st-search').value,
          ranking: el('st-rank').value,
          retrieval: el('st-ret').value,
          deduplication: el('st-dedup').value,
          consolidation: el('st-cons').value,
          forgetting: el('st-forget').value,
          context: el('st-ctx').value,
          semanticWeight: Number(el('st-semw').value),
          lambda: Number(el('st-lambda').value),
          tokenBudget: Number(el('st-budget').value) || 80
        })
      });
      var stages = res.stages || [];
      el('strat-result').innerHTML =
        '<div class="card card-bp" style="margin-bottom:10px;">' +
          '<div class="card-head"><div class="card-title"><span class="card-dot"></span>Pipeline Execution (' + stages.length + ' stages)</div>' +
          '<span class="mono small muted">' + fmtNum(res.trace.durationMs, 2) + ' ms recall &middot; ' + res.context.tokensUsed + '/' + res.context.tokenBudget + ' tok</span></div>' +
          '<div class="table-wrap" style="border:none;box-shadow:none;"><table><thead><tr><th>Stage</th><th>Strategy</th><th>Input</th><th>Selected</th><th>Rejected</th><th>Latency</th><th>Tokens</th></tr></thead><tbody>' +
          stages.map(function (st) {
            return '<tr><td><span class="badge b-blue">' + esc(st.stage) + '</span></td>' +
              '<td class="mono small">' + esc(st.strategy) + '</td>' +
              '<td class="mono">' + st.inputCount + '</td>' +
              '<td class="mono">' + (st.selectedIds || []).length + '</td>' +
              '<td class="mono">' + (st.rejectedIds || []).length + '</td>' +
              '<td class="mono">' + fmtNum(st.durationMs, 2) + ' ms</td>' +
              '<td class="mono">' + (st.tokenUsage != null ? st.tokenUsage : '—') + '</td></tr>';
          }).join('') +
          '</tbody></table></div>' +
          jsonBlock(stages, 'Inspect full StrategyStageTrace JSON') +
        '</div>';
      toast('Strategy pipeline complete');
    } catch (e) { toast(e.message, true); }
  };

  function switchStTab(tab) {
    ['pipe', 'replay', 'tune'].forEach(function (k) {
      el('st-pane-' + k).style.display = k === tab ? (k === 'pipe' ? 'block' : 'flex') : 'none';
      el('btn-st-tab-' + k).classList.toggle('active', k === tab);
    });
  }
  el('btn-st-tab-pipe').onclick = function () { switchStTab('pipe'); };
  el('btn-st-tab-replay').onclick = function () { switchStTab('replay'); };
  el('btn-st-tab-tune').onclick = function () { switchStTab('tune'); };

  el('btn-rp-run').onclick = async function () {
    try {
      var terms = el('rp-terms').value.split(',').map(function (t) { return t.trim(); }).filter(Boolean);
      var res = await api('/api/replay', {
        method: 'POST',
        body: JSON.stringify({
          query: el('rp-query').value.trim(),
          scope: getScope(),
          limit: Number(el('rp-limit').value) || 4,
          tokenBudget: Number(el('rp-budget').value) || 96,
          expectedTerms: terms,
          original: { search: el('rp-orig-search').value, ranking: el('rp-orig-rank').value, retrieval: el('rp-orig-ret').value },
          replay: { search: el('rp-rep-search').value, ranking: el('rp-rep-rank').value, retrieval: el('rp-rep-ret').value }
        })
      });
      var o = res.original;
      var r = res.replay;
      var shifts = (res.rankingChanges || []).map(function (c) {
        var bCls = c.statusChange === 'added' ? 'b-green' : c.statusChange === 'dropped' ? 'b-red' : 'b-blue';
        return '<tr><td>' + esc(c.content) + '</td><td class="mono">' + (c.originalRank || '—') + '</td><td class="mono">' + (c.replayRank || '—') + '</td><td><span class="badge ' + bCls + '">' + esc(c.statusChange) + '</span></td></tr>';
      }).join('');
      el('rp-result').innerHTML =
        '<div class="grid-2">' +
          '<div class="card"><div class="card-head"><div class="card-title">Original (' + esc(o.label) + ')</div><span class="mono small">' + fmtNum(o.latencyMs, 2) + ' ms · ' + o.tokensUsed + ' tok</span></div>' +
            '<div class="small muted">Recall@K: ' + fmtNum(o.recallAtK, 2) + ' · MRR: ' + fmtNum(o.mrr, 2) + ' · Context: ' + o.contextSize + ' tok</div>' +
            '<pre class="pre-json">' + esc(o.finalContext || '(empty context)') + '</pre></div>' +
          '<div class="card card-bp"><div class="card-head"><div class="card-title">Replay (' + esc(r.label) + ')</div><span class="mono small">' + fmtNum(r.latencyMs, 2) + ' ms · ' + r.tokensUsed + ' tok</span></div>' +
            '<div class="small muted">Recall@K: ' + fmtNum(r.recallAtK, 2) + ' · MRR: ' + fmtNum(r.mrr, 2) + ' · Context: ' + r.contextSize + ' tok</div>' +
            '<pre class="pre-json">' + esc(r.finalContext || '(empty context)') + '</pre></div>' +
        '</div>' +
        '<div class="card" style="margin-top:10px;"><div class="card-head"><div class="card-title"><span class="card-dot"></span>Ranking Changes (non-mutating replay)</div><span class="badge b-green">Production untouched</span></div>' +
          '<div class="table-wrap" style="border:none;box-shadow:none;"><table><thead><tr><th>Memory</th><th>Original #</th><th>Replay #</th><th>Change</th></tr></thead><tbody>' + shifts + '</tbody></table></div></div>';
      toast('Replay complete (non-mutating)');
    } catch (e) { toast(e.message, true); }
  };

  el('btn-opt-run').onclick = async function () {
    try {
      var res = await api('/api/optimize', {
        method: 'POST',
        body: JSON.stringify({
          objective: {
            recall: 'maximize',
            latency: el('opt-lat').value.trim() || '<50ms',
            contextTokens: el('opt-tok').value.trim() || '<3000'
          }
        })
      });
      var rec = res.recommended;
      window._lastRec = rec;
      el('opt-result').innerHTML =
        '<div class="card card-bp"><div class="card-head"><div class="card-title"><span class="card-dot"></span>Recommended Pipeline (' + res.evaluatedCount + ' tested)</div>' +
          '<button class="btn sm primary" onclick="applyRec()">Load into Strategy Lab</button></div>' +
          '<div class="small muted" style="margin-bottom:8px;">' + esc(res.explanation) + '</div>' +
          '<div class="kv small">' +
            '<div class="kv-k">Search</div><div class="mono">' + esc(rec.search) + ' (vec=' + rec.vectorWeight + ', bm25=' + rec.bm25Weight + ')</div>' +
            '<div class="kv-k">Ranker</div><div class="mono">' + esc(rec.ranker) + '</div>' +
            '<div class="kv-k">Retriever</div><div class="mono">' + esc(rec.retriever) + (rec.mmrLambda != null ? ' (lambda=' + rec.mmrLambda + ')' : '') + ' · topK=' + rec.topK + '</div>' +
            '<div class="kv-k">Metrics</div><div class="mono">Recall@K=' + fmtNum(res.metrics.recallAtK, 2) + ' · MRR=' + fmtNum(res.metrics.mrr, 2) + ' · ' + fmtNum(res.metrics.avgLatencyMs, 2) + ' ms · ' + res.metrics.avgTokensUsed + ' tok</div>' +
          '</div></div>';
      toast('Generated tuning recommendation');
    } catch (e) { toast(e.message, true); }
  };

  window.applyRec = function () {
    var rec = window._lastRec;
    if (!rec) return;
    el('st-search').value = rec.search;
    el('st-rank').value = rec.ranker === 'weighted' ? 'weighted' : 'rrf';
    el('st-ret').value = rec.retriever === 'mmr' ? 'mmr' : 'topk';
    el('st-semw').value = String(rec.vectorWeight);
    if (rec.mmrLambda != null) el('st-lambda').value = String(rec.mmrLambda);
    switchStTab('pipe');
    toast('Loaded recommendation into Strategy Lab (review & run)');
  };

  el('btn-strat-compare').onclick = async function () {
    try {
      var res = await api('/api/evals/compare', {
        method: 'POST',
        body: JSON.stringify({ pipelines: ['bm25', 'vector', 'hybrid', 'hybrid-mmr'] })
      });
      el('strat-compare-result').innerHTML =
        '<div class="card card-bp">' +
          '<div class="card-head"><div class="card-title"><span class="card-dot"></span>Side-by-Side Strategy Comparison</div><span class="badge b-green">Winner: ' + esc(res.winnerId) + '</span></div>' +
          '<div class="table-wrap" style="border:none;box-shadow:none;"><table><thead><tr><th>Preset</th><th>Recall@K</th><th>Precision@K</th><th>MRR</th><th>Avg Latency</th><th>Avg Tokens</th><th>Context Size</th></tr></thead><tbody>' +
          (res.rows || []).map(function (r) {
            var win = r.id === res.winnerId;
            return '<tr><td><strong>' + esc(r.label) + '</strong>' + (win ? ' <span class="badge b-green">WINNER</span>' : '') +
              '<div class="small dim mono">' + esc(Object.keys(r.strategies || {}).map(function (k) { return k + ':' + r.strategies[k]; }).join(' · ')) + '</div></td>' +
              '<td class="mono">' + fmtNum(r.recallAtK, 2) + '</td>' +
              '<td class="mono">' + fmtNum(r.precisionAtK, 2) + '</td>' +
              '<td class="mono"><strong>' + fmtNum(r.mrr, 2) + '</strong></td>' +
              '<td class="mono">' + fmtNum(r.avgLatencyMs, 2) + ' ms</td>' +
              '<td class="mono">' + r.avgTokensUsed + '</td>' +
              '<td class="mono">' + r.avgContextSize + ' tok</td></tr>';
          }).join('') +
          '</tbody></table></div>' +
        '</div>';
      toast('Compared ' + (res.rows || []).length + ' strategy presets');
    } catch (e) { toast(e.message, true); }
  };
  el('import-file').onchange = async function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      var txt = await file.text();
      var parsed = JSON.parse(txt);
      var list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.memories) ? parsed.memories : null);
      if (!list) throw new Error('Expected a JSON array or { memories: [...] } export bundle.');
      var res = await api('/api/import', {
        method: 'POST',
        body: JSON.stringify({ memories: list })
      });
      toast('Imported ' + res.imported + ' memory(ies), skipped ' + res.skipped);
      nav(state.view);
    } catch (err) {
      toast('Import failed: ' + err.message, true);
    } finally {
      e.target.value = '';
    }
  };
  el('btn-raw-load').onclick = loadRawTraces;
  el('btn-tr-clear').onclick = async function () {
    try {
      await api('/api/traces', { method: 'DELETE' });
      toast('Traces cleared');
      loadRequests();
      loadRawTraces();
    } catch (e) { toast(e.message, true); }
  };

  document.querySelectorAll('[data-dtab]').forEach(function (t) {
    t.onclick = function () {
      var id = t.getAttribute('data-dtab');
      document.querySelectorAll('[data-dtab]').forEach(function (x) { x.classList.toggle('active', x === t); });
      ['diag', 'evals', 'exp'].forEach(function (k) {
        el('dtab-' + k).style.display = k === id ? 'block' : 'none';
      });
    };
  });
  // PLAYGROUND & TRACE REPLAY / TIME TRAVEL
  var cachedRegistry = null;
  function fillSelect(node, items, selectedId) {
    if (!node || !items) return;
    node.innerHTML = items.map(function (it) {
      return '<option value="' + esc(it.id) + '"' + (it.id === selectedId ? ' selected' : '') + '>' + esc(it.label) + '</option>';
    }).join('');
  }
  async function loadStrategyRegistry() {
    if (!cachedRegistry) {
      try { cachedRegistry = await api('/api/strategies/registry'); } catch (e) { return null; }
    }
    fillSelect(el('pg-search'), cachedRegistry.search, 'hybrid');
    fillSelect(el('pg-retrieval'), cachedRegistry.retrieval, 'topk');
    fillSelect(el('pg-ranking'), cachedRegistry.ranking, 'rrf');
    fillSelect(el('pg-context'), cachedRegistry.context, 'relevance');
    return cachedRegistry;
  }

  async function runPlaygroundRemember() {
    var content = el('pg-content').value.trim();
    if (!content) { toast('Enter input text', true); return; }
    var metaRaw = el('pg-meta').value.trim();
    var metadata = undefined;
    if (metaRaw) {
      try { metadata = JSON.parse(metaRaw); } catch (e) { toast('Metadata must be valid JSON', true); return; }
    }
    el('pg-rem-meta').textContent = 'Running...';
    try {
      var res = await api('/api/playground/remember', {
        method: 'POST',
        body: JSON.stringify({
          content: content,
          scope: getScope(),
          source: el('pg-source').value.trim() || 'playground',
          metadata: metadata,
        }),
      });
      el('pg-rem-meta').textContent = fmtNum(res.trace.durationMs, 2) + ' ms · trace ' + (res.traceId || '');
      var memCards = (res.memories || []).map(function (m) {
        return '<div style="border:1px solid var(--border);border-left:3px solid var(--green);border-radius:4px;padding:9px;margin-bottom:8px;background:var(--bg-panel-deep);">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;">' +
            '<strong>&#10003; ' + esc(m.content) + '</strong>' +
            '<span class="toolbar">' + statusBadge(m.status) + '<span class="badge b-blue">' + esc(m.type) + '</span></span>' +
          '</div>' +
          '<div class="mono small muted" style="margin-top:4px;">id=' + esc(m.id) + ' &middot; conf=' + fmtNum(m.confidence, 2) + ' &middot; imp=' + fmtNum(m.importance, 2) + ' &middot; src=' + esc(m.provenance && m.provenance.source || '—') + '</div>' +
          (m.metadata && Object.keys(m.metadata).length ? '<div class="mono small dim" style="margin-top:2px;">metadata: ' + esc(JSON.stringify(m.metadata)) + '</div>' : '') +
        '</div>';
      }).join('');
      el('pg-rem-out').innerHTML =
        renderPipelineStrip(res.trace.stages) +
        (memCards || '<div class="empty">No new memories created (' + res.trace.skippedCount + ' skipped / reinforced).</div>') +
        jsonBlock(res.trace, 'Generated FormationTrace JSON');
      toast('Stored ' + (res.memories || []).length + ' memory(ies)');
    } catch (e) {
      el('pg-rem-meta').textContent = 'Error';
      el('pg-rem-out').innerHTML = '<div class="empty" style="color:var(--red);">' + esc(e.message) + '</div>';
    }
  }

  async function runPlaygroundRecall() {
    var query = el('pg-query').value.trim();
    if (!query) { toast('Enter a query', true); return; }
    el('pg-rec-out').innerHTML = '<div class="empty">Running real recall pipeline...</div>';
    try {
      var res = await api('/api/playground/recall', {
        method: 'POST',
        body: JSON.stringify({
          query: query,
          scope: getScope(),
          search: el('pg-search').value || 'hybrid',
          retrieval: el('pg-retrieval').value || 'topk',
          ranking: el('pg-ranking').value || 'rrf',
          context: el('pg-context').value || 'relevance',
          limit: Number(el('pg-topk').value) || 5,
          tokenBudget: Number(el('pg-budget').value) || 96,
        }),
      });
      var tr = res.trace;
      var cands = (tr.candidates || []).map(function (c) {
        var bCls = c.selected ? 'b-green' : 'b-gray';
        var scores = [];
        if (c.semanticScore != null) scores.push('semantic ' + fmtNum(c.semanticScore, 2));
        if (c.relevanceScore != null) scores.push('lexical ' + fmtNum(c.relevanceScore, 2));
        if (c.recencyScore != null) scores.push('recency ' + fmtNum(c.recencyScore, 2));
        if (c.importanceScore != null) scores.push('importance ' + fmtNum(c.importanceScore, 2));
        scores.push('final ' + fmtNum(c.finalScore, 2));
        return '<div style="border:1px solid var(--border);border-left:3px solid ' + (c.selected ? 'var(--green)' : 'var(--border-strong)') + ';border-radius:4px;padding:9px;margin-bottom:6px;background:var(--bg-panel-deep);">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
            '<strong>' + esc(c.content || c.memoryId) + '</strong>' +
            '<span class="badge ' + bCls + '">' + (c.selected ? 'SELECTED' : 'REJECTED') + '</span>' +
          '</div>' +
          '<div class="mono small muted" style="margin-top:4px;">' + esc(scores.join(' · ')) + '</div>' +
          '<div class="small dim" style="margin-top:2px;">' + esc(c.reason || '') + '</div>' +
        '</div>';
      }).join('');
      var tid = res.traceId || '';
      var cid = res.correlationId || '';
      el('pg-rec-out').innerHTML =
        '<div class="card card-bp">' +
          '<div class="card-head">' +
            '<div class="card-title"><span class="card-dot"></span>RETRIEVAL PIPELINE &middot; ' + fmtNum(tr.durationMs, 2) + ' ms</div>' +
            '<span class="toolbar">' +
              '<button class="btn sm" onclick="nav(\\'requests\\');el(\\'req-filter\\').value=\\'' + esc(cid) + '\\';loadRequests();">Open in Traces</button>' +
              (tid ? '<button class="btn sm primary" onclick="jumpToTraceReplay(\\'' + esc(tid) + '\\', \\'' + esc(cid) + '\\')">Replay with Changes</button>' : '') +
            '</span>' +
          '</div>' +
          (tr.processedQuery && tr.processedQuery !== tr.originalQuery
            ? '<div class="small muted" style="margin-bottom:6px;">Query: <span class="mono">' + esc(tr.originalQuery || tr.query) + '</span> &rarr; <span class="mono">' + esc(tr.processedQuery) + '</span></div>'
            : '') +
          renderPipelineStrip(tr.stages) +
          '<div style="margin-top:8px;">' + (cands || '<div class="empty">No candidate memories matched this scope.</div>') + '</div>' +
          '<div style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px;">' +
            '<div class="kpi-label" style="margin-bottom:4px;">FINAL CONTEXT (' + res.context.tokensUsed + '/' + res.context.tokenBudget + ' tok &middot; ' + res.context.droppedCount + ' dropped)</div>' +
            '<pre class="pre-json">' + esc(res.context.finalContext || '(empty context)') + '</pre>' +
          '</div>' +
        '</div>';
      toast('Recalled ' + tr.selectedCount + ' / ' + tr.candidateCount);
    } catch (e) {
      el('pg-rec-out').innerHTML = '<div class="empty" style="color:var(--red);">' + esc(e.message) + '</div>';
    }
  }

  window.jumpToTraceReplay = async function (traceId, corrId) {
    nav('requests');
    el('req-filter').value = corrId || '';
    await loadRequests();
    var target = (state.requests || []).find(function (r) { return r.correlationId === corrId; }) || (state.requests || [])[0];
    if (target) {
      var idx = target.stages.findIndex(function (s) { return s.id === traceId; });
      state.selectedStageIdx = idx >= 0 ? idx : 0;
      renderRequestDetail(target);
      var stage = target.stages[state.selectedStageIdx];
      if (stage) openTraceReplay(stage);
    }
  };

  async function openTraceReplay(stage) {
    var drawer = el('trace-replay-drawer');
    if (!drawer) return;
    var reg = await loadStrategyRegistry();
    var snap = stage.configurationSnapshot || {};
    var normStrategy = function (s) {
      var v = String(s || '').toLowerCase();
      if (v.indexOf('reciprocal') >= 0 || v.indexOf('rrf') >= 0) return 'rrf';
      if (v.indexOf('weighted') >= 0) return 'weighted';
      if (v.indexOf('cosine') >= 0) return 'cosine';
      if (v.indexOf('top-k') >= 0 || v.indexOf('topk') >= 0) return 'topk';
      if (v.indexOf('mmr') >= 0) return 'mmr';
      if (v.indexOf('threshold') >= 0) return 'threshold';
      if (v.indexOf('bm25') >= 0) return 'bm25';
      if (v.indexOf('vector') >= 0) return 'vector';
      if (v.indexOf('hybrid') >= 0) return 'hybrid';
      return v;
    };
    var opts = function (list, cur) {
      var norm = normStrategy(cur);
      return (list || []).map(function (it) {
        var match = norm === it.id;
        return '<option value="' + esc(it.id) + '"' + (match ? ' selected' : '') + '>' + esc(it.label) + '</option>';
      }).join('');
    };
    var controls = stage.kind === 'retrieval'
      ? '<div class="field-row" style="margin-bottom:8px;">' +
          '<div class="field"><label>Search</label><select class="select" id="rep-search">' + opts(reg && reg.search, snap.searchStrategy) + '</select></div>' +
          '<div class="field"><label>Retrieval</label><select class="select" id="rep-ret">' + opts(reg && reg.retrieval, snap.retrievalStrategy) + '</select></div>' +
          '<div class="field"><label>Ranking</label><select class="select" id="rep-rank">' + opts(reg && reg.ranking, snap.rankingStrategy) + '</select></div>' +
          '<div class="field"><label>Top K</label><input class="input mono" id="rep-topk" type="number" value="' + (snap.topK || 5) + '" min="1" max="50" style="width:72px;" /></div>' +
        '</div>'
      : '<div class="small muted" style="margin-bottom:8px;">Re-runs Remember extraction non-mutatingly in an isolated store.</div>';

    drawer.innerHTML =
      '<div class="card" style="border:1px solid var(--accent-2);background:var(--bg-panel);">' +
        '<div class="card-head">' +
          '<div class="card-title"><span class="card-dot"></span>Trace Replay &middot; ' + esc(stage.id) + '</div>' +
          '<span class="badge b-amber">Replay against current memory state</span>' +
        '</div>' +
        controls +
        '<div class="toolbar">' +
          '<button class="btn sm" id="btn-rep-orig">Replay (Original)</button>' +
          '<button class="btn sm primary" id="btn-rep-run">Run Replay</button>' +
        '</div>' +
        '<div id="rep-result" style="margin-top:10px;"></div>' +
        '<div id="rep-lineage" style="margin-top:10px;"></div>' +
      '</div>';

    var execReplay = async function (useOriginal) {
      var body = (!useOriginal && stage.kind === 'retrieval')
        ? {
            search: el('rep-search').value,
            retrieval: el('rep-ret').value,
            ranking: el('rep-rank').value,
            limit: Number(el('rep-topk').value) || 5,
          }
        : {};
      try {
        var out = await api('/api/traces/' + encodeURIComponent(stage.id) + '/replay', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        if (out.kind === 'formation') {
          el('rep-result').innerHTML =
            '<div class="small muted" style="margin-bottom:6px;">' + esc(out.note) + ' &middot; Linked trace: <span class="mono">' + esc(out.replayTraceId) + '</span></div>' +
            '<div class="table-wrap"><table><thead><tr><th>Metric</th><th>Original</th><th>Replay</th></tr></thead><tbody>' +
            '<tr><td>Accepted</td><td class="mono">' + out.original.acceptedCount + '</td><td class="mono">' + out.replay.acceptedCount + '</td></tr>' +
            '<tr><td>Skipped</td><td class="mono">' + out.original.skippedCount + '</td><td class="mono">' + out.replay.skippedCount + '</td></tr>' +
            '<tr><td>Latency</td><td class="mono">' + fmtNum(out.original.durationMs, 2) + ' ms</td><td class="mono">' + fmtNum(out.replay.durationMs, 2) + ' ms</td></tr>' +
            '</tbody></table></div>';
        } else {
          var c = out.comparison;
          el('rep-result').innerHTML =
            '<div class="small muted" style="margin-bottom:6px;">' + esc(out.note) + ' &middot; Linked trace: <span class="mono">' + esc(out.replayTraceId) + '</span></div>' +
            '<div class="table-wrap" style="margin-bottom:8px;"><table><thead><tr><th>Field</th><th>Original</th><th>Replay</th></tr></thead><tbody>' +
              '<tr><td>Search</td><td class="mono">' + esc(c.original.strategies.search) + '</td><td class="mono">' + esc(c.replay.strategies.search) + '</td></tr>' +
              '<tr><td>Ranking</td><td class="mono">' + esc(c.original.strategies.ranking) + '</td><td class="mono">' + esc(c.replay.strategies.ranking) + '</td></tr>' +
              '<tr><td>Retrieval</td><td class="mono">' + esc(c.original.strategies.retrieval) + '</td><td class="mono">' + esc(c.replay.strategies.retrieval) + '</td></tr>' +
              '<tr><td>Top K</td><td class="mono">' + out.originalConfig.topK + '</td><td class="mono">' + out.replayConfig.topK + '</td></tr>' +
              '<tr><td>Candidates</td><td class="mono">' + (c.original.selected.length + c.original.rejected.length) + '</td><td class="mono">' + (c.replay.selected.length + c.replay.rejected.length) + '</td></tr>' +
              '<tr><td>Selected</td><td class="mono">' + c.original.selected.length + '</td><td class="mono">' + c.replay.selected.length + '</td></tr>' +
              '<tr><td>Latency</td><td class="mono">' + fmtNum(c.original.latencyMs, 2) + ' ms</td><td class="mono">' + fmtNum(c.replay.latencyMs, 2) + ' ms</td></tr>' +
              '<tr><td>Result overlap</td><td colspan="2" class="mono"><strong>' + esc(out.overlap.label) + '</strong></td></tr>' +
            '</tbody></table></div>' +
            '<div class="grid-3" style="gap:8px;margin-bottom:8px;">' +
              '<div style="border:1px solid var(--border);padding:8px;border-radius:4px;"><div class="kpi-label">UNCHANGED (' + out.unchanged.length + ')</div>' +
                (out.unchanged.map(function (x) { return '<div class="small" style="margin-top:4px;">&#10003; ' + esc(x.content || x.memoryId) + (x.scoreDelta != null ? ' <span class="mono dim">(&Delta; ' + fmtNum(x.scoreDelta, 3) + ')</span>' : '') + '</div>'; }).join('') || '<div class="small dim">None</div>') + '</div>' +
              '<div style="border:1px solid var(--green);padding:8px;border-radius:4px;"><div class="kpi-label" style="color:var(--green);">NEWLY SELECTED (' + out.added.length + ')</div>' +
                (out.added.map(function (x) { return '<div class="small" style="margin-top:4px;">+ ' + esc(x.content || x.memoryId) + ' <span class="mono dim">(' + fmtNum(x.replayScore, 2) + ')</span></div>'; }).join('') || '<div class="small dim">None</div>') + '</div>' +
              '<div style="border:1px solid var(--red);padding:8px;border-radius:4px;"><div class="kpi-label" style="color:var(--red);">REMOVED (' + out.removed.length + ')</div>' +
                (out.removed.map(function (x) { return '<div class="small" style="margin-top:4px;">&minus; ' + esc(x.content || x.memoryId) + ' <span class="mono dim">(' + fmtNum(x.originalScore, 2) + ')</span></div>'; }).join('') || '<div class="small dim">None</div>') + '</div>' +
            '</div>' +
            '<div class="grid-2" style="gap:8px;">' +
              '<div style="padding:8px;background:var(--bg-panel-deep);border-radius:4px;"><div class="kpi-label">ORIGINAL PIPELINE</div><div class="mono small" style="margin-top:4px;">Query &rarr; ' + esc(c.original.strategies.search) + ' &rarr; ' + esc(c.original.strategies.ranking) + ' &rarr; ' + esc(c.original.strategies.retrieval) + '(' + out.originalConfig.topK + ') &rarr; Context (' + c.original.tokensUsed + ' tok)</div></div>' +
              '<div style="padding:8px;background:var(--bg-panel-deep);border-radius:4px;"><div class="kpi-label">REPLAY PIPELINE</div><div class="mono small" style="margin-top:4px;">Query &rarr; ' + esc(c.replay.strategies.search) + ' &rarr; ' + esc(c.replay.strategies.ranking) + ' &rarr; ' + esc(c.replay.strategies.retrieval) + '(' + out.replayConfig.topK + ') &rarr; Context (' + c.replay.tokensUsed + ' tok)</div></div>' +
            '</div>';
        }
        loadTraceLineage(stage.id);
        toast('Replay complete (non-mutating)');
      } catch (e) { toast(e.message, true); }
    };

    el('btn-rep-orig').onclick = function () { execReplay(true); };
    el('btn-rep-run').onclick = function () { execReplay(false); };
    loadTraceLineage(stage.id);
  }

  async function loadTraceLineage(traceId) {
    var box = el('rep-lineage');
    if (!box) return;
    try {
      var lin = await api('/api/traces/' + encodeURIComponent(traceId) + '/lineage');
      var rows = (lin.replays || []).map(function (r) {
        return '<div class="mono small" style="padding-left:14px;border-left:2px solid var(--accent-2);margin:4px 0;">&lfloor; Replay <strong>' + esc(r.id) + '</strong> &middot; ' + esc(r.summary) + '</div>';
      }).join('');
      box.innerHTML = '<div class="kpi-label" style="margin-bottom:4px;">REPLAY LINEAGE</div>' +
        '<div class="mono small">Root Trace <strong>' + esc(lin.root.id) + '</strong> &middot; ' + esc(lin.root.summary) + '</div>' +
        (rows || '<div class="small dim" style="padding-left:14px;margin-top:4px;">No replays recorded yet.</div>');
    } catch (e) {}
  }

  el('btn-pg-remember').onclick = runPlaygroundRemember;
  el('btn-pg-recall').onclick = runPlaygroundRecall;

  el('btn-dg-run').onclick = runDiagnose;
  el('btn-ev-run').onclick = runEvals;
  el('btn-exp-run').onclick = runExperiments;

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (e.key === 'Escape') {
      state.selectedMemId = null;
      el('mem-detail').innerHTML = '<div class="empty">Select any memory row to inspect details, provenance, conflicts, lifecycle timeline, and related traces.</div>';
      el('mem-maint-out').style.display = 'none';
      return;
    }
    if (typing) return;
    if (e.key === '/') {
      e.preventDefault();
      nav('memories');
      el('mem-search').focus();
    } else if (e.key === 'p' || e.key === 'P') nav('playground');
    else if (e.key === '1') nav('overview');
    else if (e.key === '2') nav('memories');
    else if (e.key === '3') nav('formation');
    else if (e.key === '4') nav('retrieval');
    else if (e.key === '5') nav('context');
    else if (e.key === '6') nav('requests');
    else if (e.key === '7') nav('diagnostics');
    else if (e.key === '8') nav('connectors');
    else if (e.key === '9') nav('strategies');
  });

  // Boot + live SSE auto-refresh when local files change (e.g. from MCP agent calls)
  loadOverview();
  if (typeof EventSource === 'function') {
    var es = new EventSource('/api/events');
    es.addEventListener('connected', function () {
      var lp = el('live-pill');
      var ll = el('live-label');
      if (lp) lp.classList.remove('offline');
      if (ll) ll.textContent = 'LIVE · LOCAL-FIRST';
    });
    es.addEventListener('update', function () {
      if (state.view === 'overview') loadOverview();
      else if (state.view === 'memories') loadMemories();
      else if (state.view === 'requests') loadRequests();
    });
    es.onerror = function () {
      var lp = el('live-pill');
      var ll = el('live-label');
      if (lp) lp.classList.add('offline');
      if (ll) ll.textContent = 'OFFLINE · LOCAL';
    };
  }
})();
</script>
</body>
</html>`;
}
