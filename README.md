# Gawkyy — Generic Application Wrapper

[![License: GPL v2](https://img.shields.io/badge/License-GPLv2-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)
[![SQLite](https://img.shields.io/badge/SQLite-WebAssembly-003B57.svg?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![PWA](https://img.shields.io/badge/PWA-100%25%20Offline-5A0FC8.svg?logo=pwa&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
[![GitHub Repository](https://img.shields.io/badge/GitHub-davidgma%2Fgeneric--application--wrapper-181717.svg?logo=github&logoColor=white)](https://github.com/davidgma/generic-application-wrapper)
[![Google AI Studio](https://img.shields.io/badge/Google%20AI%20Studio-Project-4285F4.svg?logo=google&logoColor=white)](https://aistudio.google.com/)

> **Gawkyy** (v1.59) is an offline-first, web-native personal and business application platform designed as a modern, cross-platform successor to Microsoft Access. Built on WebAssembly SQLite, in-browser Sucrase TSX compilation, reactive Excel-compatible spreadsheets, and multi-drive cloud/local storage via Clockie H2 Bridge v1.6.

---

## 🌟 Key Highlights

- **Single-File Portability**: All your data—relational schema, user records, saved queries, visual reports, and even dynamic React TSX plugins—lives in a single portable `.sqlite` file.
- **100% Client-Side & Offline Ready**: Executes SQLite natively in your browser via [sql.js](https://sql.js.org/) (WebAssembly). Zero mandatory server dependencies, complete privacy, and full offline operation via Progressive Web App (PWA) standards.
- **Flexible Local & Multi-Drive Cloud Storage**:
  - **Local Disk Storage**: Uses the [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API) for lock-free manual open and save of local `.sqlite` files, with pre-save timestamp checks to warn before overwriting external changes.
  - **Clockie H2 Extension Bridge v1.6**: Connects Gawkyy and custom user components to **pCloud, Google Drive, Dropbox, and Local Drive** without storing cloud OAuth credentials in the web app, with live file/folder observation, automatic session recovery, and optimistic concurrency (`expectedRevision`) clash protection.
  - **Conflict Protection**: If a database file changes externally before you save, Gawkyy opens a conflict dialog letting you reload the external copy, overwrite it, or save your changes under a new filename.
- **Dynamic TSX Plugin Engine**: Build custom applications directly inside SQLite (`t_gaw_ext_plugins`). Dynamic plugins are written in React TSX, transpiled in milliseconds via [Sucrase](https://sucrase.io/), and safely isolated inside React Error Boundaries (Plugin Safe Mode).
- **Embedded Monaco IDE**: Full Visual Studio Code editor experience inside the browser with syntax highlighting, live `gaw.d.ts` TypeScript autocompletion, Prettier auto-formatting, customizable toolbars and keyboard shortcuts, SQL scratchpad, and Full-Screen IDE / App Mode switching (`Ctrl + Shift + F`).
- **Spreadsheet Studio**: Excel-compatible calculation grid supporting recursive formulas (`=SUM`, `=AVERAGE`, `=COUNT`, `=MIN`, `=MAX`, cell-reference arithmetic, cycle detection), multi-sheet workbooks, CSV export, and bi-directional SQL table integration.
- **Visual Report Generator and Designer**: Connect SQL queries to publication-grade executive reports with KPI summary scorecards, multi-column aggregation tables, charts, and clean print/PDF layouts.

---

## 🛠️ Technology Stack & Official References

| Technology | Role | Documentation |
| :--- | :--- | :--- |
| **TypeScript** | Primary programming language | [typescriptlang.org](https://www.typescriptlang.org/) |
| **React 19** | Declarative component UI & plugin host | [react.dev](https://react.dev/) |
| **SQLite** | Core relational database engine | [sqlite.org](https://www.sqlite.org/) |
| **sql.js** | WebAssembly SQLite compilation runtime | [sql.js.org](https://sql.js.org/) |
| **Progressive Web App (PWA)** | Offline caching & installability | [MDN PWA Docs](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps) |
| **File System Access API** | Lock-free manual local disk open and save | [MDN File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API) |
| **Clockie H2 Bridge v1.6** | Multi-drive access for pCloud, Google Drive, Dropbox, and Local Drive | Managed via the Clockie H2 browser extension bridge (`gaw.bridge`) |
| **HTML5 & Web APIs** | Semantic layout, drag-and-drop, IndexedDB | [MDN HTML5 Docs](https://developer.mozilla.org/en-US/docs/Web/HTML) |
| **CSS3 & Tailwind CSS** | High-density styling & theme design | [tailwindcss.com](https://tailwindcss.com/) & [MDN CSS3](https://developer.mozilla.org/en-US/docs/Web/CSS) |
| **JavaScript (ES2022+)** | Web standards, async/await, typed arrays | [MDN JavaScript Docs](https://developer.mozilla.org/en-US/docs/Web/JavaScript) |
| **Monaco Editor** | Visual Studio Code in-browser IDE | [microsoft.github.io/monaco-editor](https://microsoft.github.io/monaco-editor/) |
| **Sucrase** | Fast client-side JSX/TSX transpiler | [sucrase.io](https://sucrase.io/) |
| **Lucide Icons** | SVG iconography | [lucide.dev](https://lucide.dev/) |
| **Vite** | Modern frontend bundle & development server | [vitejs.dev](https://vitejs.dev/) |
| **Google AI Studio** | Application conception & engineering platform | [aistudio.google.com](https://aistudio.google.com/) |
| **GitHub Repository** | Public source code repository | [github.com/davidgma/generic-application-wrapper](https://github.com/davidgma/generic-application-wrapper) |

---

## 🚀 Getting Started Developing an App Using Gawkyy

You can start designing and running your own database applications immediately in your browser—no command line or build tools required:

1. **Launch Gawkyy**: Open the live application at [**gawkky.freshfood.rocks**](https://gawkky.freshfood.rocks).
2. **Access the Application User Guide**:
   - Open **Help & System Guide** from the IDE Help menu or the App Mode navigation drawer.
   - Click the **Application User Guide** tab at the top of the Help screen.
   - Here you will find in-depth operational manuals covering:
     - **Database Studio & Table Editor**: Designing relational tables, editing data inline, and executing raw SQL queries.
     - **Visual Report Generator and Designer**: Creating publication-grade reports with KPI summary scorecards, SVG charts, aggregation tables, and clean PDF exports.
     - **Spreadsheet Studio**: Using the reactive Excel-compatible formula grid (`=SUM`, `=AVERAGE`, `=COUNT`, `=MIN`, `=MAX`, arithmetic) and loading datasets from SQLite.
     - **File Storage & Clockie H2 Drives**: Opening and saving `.sqlite` databases locally via the File System Access API or across pCloud, Google Drive, Dropbox, and Local Drive via Clockie H2 Bridge v1.6 with clash-free saving.
3. **Start Building**:
   - Create tables, import CSV/Excel data, write queries, or create a new TSX component to develop interactive custom micro-apps directly within your `.sqlite` file.

---

## 📊 Visual Report Generator and Designer Guide

Publication-grade executive reports, KPI scorecards, SVG charts, and print-ready PDF export directly from SQLite.

### 🎯 Overview & Design Philosophy

The **Visual Report Generator and Designer** is Gawkyy's modern web-native successor to Microsoft Access Reports and Crystal Reports. Rather than forcing you to export data into external BI tools or spreadsheets to assemble management summaries, Gawkyy allows you to bind live SQLite SQL queries directly to beautiful, publication-ready executive documents that execute entirely inside your browser.

- **100% Reactive**: Opening a report or clicking **Refresh Data** re-executes the underlying SQL against the active SQLite database in real time.
- **Single-File Portability**: Reports are serialized as structured JSON configurations inside the SQLite database itself in the `t_gaw_ext_reports` table (with read support for legacy `t_reports`). Every visual report travels seamlessly across devices inside your portable `.sqlite` file.
- **Zero External Dependencies**: All rendering (KPI scorecards, SVG charts, data tables) runs in-browser with zero tracking or external API calls.

### 🏛️ The 6 Core Visual Report Elements

1. **Corporate Header & Metadata**:
   - Organization branding / company name
   - Report title and subtitle
   - Generation timestamp and author attribution
   - Reporting period badge (e.g., `"Q3 FY2026"`, `"Monthly Close"`)
   - Confidentiality classification tags (e.g., `"Strictly Confidential"`, `"Internal Audit"`)

2. **KPI Highlight Scorecards**:
   - Executive summary cards highlighting aggregate metrics
   - Automatic numeric formatting:
     - **Currency**: `$1,250,000.00`
     - **Percent**: `18.4%`
     - **Number**: `4,520`
     - **Text**: Custom strings
   - Secondary comparison subtitle (e.g., `"+12.5% vs prior quarter"`)

3. **Proportional Vector SVG Charts**:
   - Clean vector bar charts, line trends, and donut distributions
   - Maps categorical SQL label columns to numerical metric values
   - Custom brand color palettes (Hex values) with proportional distribution bars

4. **Tabular Data Breakdown**:
   - Multi-column detail and summary tables
   - Monospace right-alignment for numeric metrics to ensure accounting precision
   - Automatic null handling (null values display as clean em-dashes `—`)
   - Optional total summary rows

5. **Executive Commentary & Audit Notes**:
   - Prominent callout memo positioned at the conclusion of the report
   - Formatted for auditor remarks, qualitative commentary, strategic recommendations, or data provenance disclaimers

6. **Zero-Watermark Print & PDF Engine**:
   - Dedicated print styling via `@media print` CSS
   - Strips application sidebars, navigation bars, headers, and interactive buttons
   - Clean Letter / A4 portrait page layout with page-break protection for board-level presentation

### 🪜 Step-by-Step Workflow: Designing a Custom Report

1. **Formulate Your SQL Query**:
   - Open **Query Studio** or the **SQL Console** in Gawkyy.
   - Formulate and test your aggregation query.
   - Use clear column aliases (e.g., `AS total_revenue`, `AS units_sold`, `AS avg_price`) so columns are immediately recognizable when configuring widgets.

2. **Create the Report Entry**:
   - Navigate to **Reports** in the left navigation sidebar.
   - Click **Add Report (+)** or select an existing report and click **Customize Report**.

3. **Bind Data Source & Configure Metadata**:
   - Choose a saved query from the dropdown or paste your custom SQL directly.
   - Set the Report Title, Subtitle, Organization Name, Period text, and confidentiality tag.

4. **Add KPI Cards & Charts**:
   - Add up to 4 KPI scorecard widgets: choose the source numeric column, display label, format (currency, percent, number), and contextual subtitle.
   - Configure SVG Charts: assign the category label column (X-axis) and metric value column (Y-axis), and select your desired accent color.

5. **Save to SQLite & Deliver**:
   - Click **Save Report**. Gawkyy serializes the layout directly into `t_gaw_ext_reports`.
   - Click **Print / Save as PDF** anytime to preview or download a formal PDF document.

### 💼 Detailed Real-World Examples with SQL & Configurations

#### Example 1: Executive Sales & Inventory Valuation Report (Retail / E-Commerce)

Summarizes current stock valuation, total unit inventory, and average prices across product categories:

```sql
SELECT
  c.name AS category_name,
  COUNT(p.id) AS product_count,
  SUM(p.units_in_stock) AS total_inventory,
  ROUND(SUM(p.units_in_stock * p.unit_price), 2) AS gross_inventory_value,
  ROUND(AVG(p.unit_price), 2) AS avg_unit_price
FROM categories c
JOIN products p ON p.category_id = c.id
GROUP BY c.id, c.name
ORDER BY gross_inventory_value DESC;
```

- **Report Header**: Title: *"Executive Sales & Inventory Valuation"*, Subtitle: *"Warehouse stock distribution & capital allocation"*, Period: *"FY2026 Inventory Close"*.
- **KPI Highlight Scorecards**:
  - Card 1: Label: *"Gross Inventory Value"*, Column: `gross_inventory_value`, Format: Currency (`$`)
  - Card 2: Label: *"Total Catalog Products"*, Column: `product_count`, Format: Number
  - Card 3: Label: *"Average Unit Price"*, Column: `avg_unit_price`, Format: Currency (`$`)
- **SVG Chart**: Bar Chart mapping Category Label (`category_name`) to Value (`gross_inventory_value`), Color: `#4f46e5` (Indigo).
- **Breakdown Table**: Displays all 5 columns with `total_inventory`, `gross_inventory_value`, and `avg_unit_price` right-aligned.

---

#### Example 2: Customer CRM & Account Activity Audit (B2B & Accounts)

Aggregates client lifetime value (LTV), total purchase volume, and recency of purchase:

```sql
SELECT
  c.company_name,
  c.country,
  COUNT(o.id) AS total_orders,
  ROUND(SUM(o.total_amount), 2) AS lifetime_value,
  ROUND(AVG(o.total_amount), 2) AS avg_order_value,
  MAX(o.order_date) AS last_purchase_date
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id
ORDER BY lifetime_value DESC
LIMIT 25;
```

- **Report Header**: Title: *"Customer CRM & Account Activity Audit"*, Subtitle: *"Top enterprise accounts by cumulative spend"*, Period: *"Trailing 12 Months"*.
- **KPI Highlight Scorecards**:
  - Card 1: Label: *"Top Accounts Cumulative Revenue"*, Column: `lifetime_value`, Format: Currency (`$`)
  - Card 2: Label: *"Average Deal Size"*, Column: `avg_order_value`, Format: Currency (`$`)
- **SVG Chart**: Bar Chart displaying Top 10 clients by Lifetime Value, Color: `#0ea5e9` (Sky Blue).
- **Breakdown Table**: Displays Company Name, Country, Total Orders, Lifetime Value, Average Order Value, and Last Purchase Date.

---

#### Example 3: Dynamic Plugins & Architecture Manifest Report (System Governance)

Audits all dynamic React TSX micro-apps and extensions stored inside the SQLite binary database:

```sql
SELECT
  id,
  name,
  version,
  CASE WHEN enabled = 1 THEN 'Active' ELSE 'Disabled' END AS status,
  menu_category,
  route,
  created_at
FROM t_gaw_ext_plugins
ORDER BY menu_category, name;
```

- **Report Header**: Title: *"Dynamic Plugins & Architecture Manifest"*, Subtitle: *"Catalog of verified TSX micro-apps running on Gawkyy runtime"*, Period: *"System Audit"*.
- **KPI Highlight Scorecards**:
  - Card 1: Label: *"Installed Plugins"*, Column: `id`, Format: Number
- **Breakdown Table**: Complete inventory of installed extensions with status badges and routes.

### 💡 Executive Reporting & PDF Printing Pro-Tips

1. **Enable Background Graphics in Browser Print Settings**:
   In the print dialog (`Ctrl + P` / `Cmd + P`), ensure the **"Background graphics"** checkbox is selected so KPI scorecard shaded containers and chart colors render faithfully in the PDF.
2. **Column Aliasing**:
   Always use explicit SQL aliases (`AS revenue`, `AS order_count`) rather than raw expression names (`SUM(price * qty)`) so table headers and KPI dropdowns display readable labels.
3. **Rounding & Currency Formats**:
   Wrap monetary calculations in SQLite's `ROUND(..., 2)` function to prevent floating-point precision artifacts from appearing in summary grids.
4. **Portrait Letter & A4 Scaling**:
   The report canvas is mathematically proportioned to fill standard Letter (8.5" x 11") and A4 portrait sheets with zero clipping and standard corporate margins.

---

## 💻 Developing Gawkyy Itself

Gawkyy can be developed and extended in two ways: through **Google AI Studio** using AI prompt-assisted vibe coding, or locally on your machine via standard TypeScript / Vite tooling.

### 🤖 Developing via Google AI Studio (Vibe Coding)

Gawkyy was created and engineered using Google AI Studio. You can inspect, fork, or clone this exact project to build your own custom features through conversational AI prompts and vibe coding:

- **AI Studio Project Link**: [https://aistudio.google.com/apps/2e169a2f-c69d-4d82-846b-143256ba31f5](https://aistudio.google.com/apps/2e169a2f-c69d-4d82-846b-143256ba31f5)
- Open the link above in Google AI Studio to clone the workspace.
- Use natural language prompts to describe new features, custom plugins, UI enhancements, or storage connectors, and AI Studio will update and build the code in real time.

### 🖥️ Local TypeScript / Vite Development

#### Prerequisites
- Node.js (v18 or higher)
- npm, pnpm, or bun

#### Local Setup

```bash
# 1. Clone the public repository
git clone https://github.com/davidgma/generic-application-wrapper.git
cd generic-application-wrapper

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

Open your browser at `http://localhost:3000`.

#### Production Build & PWA Generation

```bash
# Build the production bundle and generate service workers
npm run build

# Preview the production build locally
npm run preview
```

---

## 🧩 Plugin Developer Guide

In Gawkyy, plugins are first-class applications stored directly within the active SQLite database in the `t_gaw_ext_plugins` table. Plugins receive a `gaw` context object (API v1.0.3, documented live inside Monaco IDE via `gaw.d.ts`) providing access to database queries, UI dialogs, notifications, themes, navigation, local storage, and Clockie H2 Bridge v1.6 drives.

### Starter Plugin Boilerplate

```tsx
import React, { useState, useEffect } from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';

export default function MyCustomPlugin({ gaw }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadData = () => {
    try {
      setLoading(true);
      // Query SQLite database records as JavaScript objects
      const result = gaw.db.queryObjects('SELECT * FROM t_gaw_ext_settings LIMIT 20;');
      setRows(result || []);
      gaw.toast.success(`Loaded ${result?.length || 0} records from SQLite!`);
    } catch (err) {
      gaw.toast.error(`Query error: ${err.message || String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between p-4 rounded-xl border bg-slate-900 border-slate-800">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-blue-400" />
          <span>My Custom SQLite Plugin</span>
        </h2>
        <button
          onClick={loadData}
          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="border rounded-xl p-4 bg-slate-950/70 border-slate-800 text-xs text-slate-300 font-mono">
        <pre>{JSON.stringify(rows, null, 2)}</pre>
      </div>
    </div>
  );
}
```

### The `gaw` Context Object Reference

| API Method | Description |
| :--- | :--- |
| `gaw.db.query(sql, params)` | Executes SQL and returns `{ columns: string[], values: any[][] }`. |
| `gaw.db.queryObjects(sql, params)` | Executes SQL and returns an array of JavaScript objects `[ { id: 1, ... } ]`. |
| `gaw.db.run(sql, params)` | Runs parameterized `INSERT`, `UPDATE`, or `DELETE` statements and returns `{ rowsAffected }`. |
| `gaw.db.exec(sql)` | Executes multi-statement DDL/DML scripts and returns per-statement `QueryResult[]`. |
| `gaw.db.getTables()` | Returns an array of table names in the active SQLite database. |
| `gaw.db.getSchema()` | Returns column definitions, data types, primary keys, and row counts. |
| `gaw.toast.success(msg)` / `.error` / `.warning` / `.info` | Triggers floating notification toasts. |
| `gaw.dialog.confirm(message)` | Asynchronous confirm dialog returning `Promise<boolean>`. |
| `gaw.dialog.prompt(message, defaultValue)` | Asynchronous text input dialog returning `Promise<string \| null>`. |
| `gaw.navigation.navigate(route)` | Switches views (e.g. `'file'`, `'view'`, `'database'`, `'plugins'`, `'ide'`). |
| `gaw.navigation.openSpreadsheet(data?, name?)` | Opens Spreadsheet Studio, optionally pre-populated with a query dataset. |
| `gaw.navigation.openIDE(tabInfo)` | Opens the Monaco IDE focused on a specific plugin, table, report, or SQL query. |
| `gaw.navigation.openAI()` | Opens the AI Spec and API Reference component. |
| `gaw.storage.save()` / `.saveAs()` | Manually saves the active database to local disk via the File System Access API with pre-save timestamp conflict checks. |
| `gaw.bridge.pickFile(opts)` / `.pickSaveFile(opts)` | Opens the reusable Clockie H2 file browser or save modal across pCloud, Google Drive, Dropbox, and Local Drive. |
| `gaw.bridge.readFile()` / `.saveFile()` / `.observeFile()` | Reads, clash-free saves (`expectedRevision`), and observes files on connected Clockie H2 drives. |
| `gaw.bridge.openDatabase()` / `.saveDatabase()` | Opens or saves the active `.sqlite` database via Clockie H2 Bridge v1.6. |
| `gaw.eventBus.on(event, callback)` / `.emit(event, ...args)` | Inter-plugin and system event pub/sub bus (`db_changed`, `theme_changed`, `sidebar_changed`, etc.). |
| `gaw.apiVersion` / `gaw.theme` | Semantic component API version (`'1.0.3'`) and active theme (`'vs-dark'` or `'vs-light'`). |

---

## 🔄 File Storage, Clockie H2 Drives & Conflict Protection

Gawkyy keeps your `.sqlite` files under explicit user control without background polling loops or browser-stored cloud OAuth secrets:

1. **Manual Local Disk Open & Save**: Uses the browser File System Access API (`gaw.storage`) without locking the file on disk. Before writing changes, Gawkyy compares the disk file's modification timestamp against the last loaded/saved timestamp and alerts you if another program modified the file.
2. **Clockie H2 Bridge v1.6 (pCloud, Google Drive, Dropbox & Local Drive)**: Cloud and multi-drive file access is delegated to the companion Clockie H2 browser extension via `gaw.bridge`. Gawkyy never holds Dropbox or cloud OAuth tokens directly.
3. **Live Observation & Optimistic Concurrency**: When a database is opened from Clockie H2, Gawkyy tracks its file revision (`expectedRevision`) and subscribes to live change notifications. If the remote file changes externally, you are prompted to reload the updated database, overwrite the remote file, or save your work under a new filename.

---

## ⌨️ Keyboard Shortcuts Reference

Shortcuts can be inspected and customized anytime from **Preferences → Keyboard Shortcuts** (or the Shortcuts system component).

| Shortcut | Description |
| :--- | :--- |
| `Ctrl + Shift + P` | Open IDE Command Palette |
| `Ctrl + Shift + F` | Toggle IDE Mode / App Mode |
| `Ctrl + O` | Open Local SQLite Database File |
| `Ctrl + S` | Save Active Database (Local Disk or Clockie H2) |
| `Ctrl + Enter` | Run SQL Query / Test Active Plugin in Monaco IDE |
| `Shift + Alt + F` | Format Document with Prettier |
| `Ctrl + B` | Toggle Navigation Sidebar |

---

## 📄 License

This program is free software; you can redistribute it and/or modify it under the terms of the **GNU General Public License version 2 (GPLv2)** as published by the Free Software Foundation.

See the [LICENSE](./LICENSE) file for complete license text.
