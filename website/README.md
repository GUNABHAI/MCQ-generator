# MCQ Test Website (`website/`)

This directory contains the static frontend source files for **MCQ Test — BGS Studios**, a client-side multiple-choice quiz application built with vanilla HTML, CSS, and JavaScript.

For the full project overview, architecture, timer/scoring behavior, and repository structure, see the [root README](../README.md).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Semantic markup for the header (`#themeToggle`, `#btnGenerate`), start configuration card (`#startScreen`), quiz stage (`#quizApp`), loader overlay (`#loaderWrap`), results area (`#result`), and footer |
| `css/styles.css` | Light & dark frosted-glass CSS custom properties, glassmorphic cards/controls, SVG timer styling, and `@media (max-width: 640px)` mobile rules |
| `js/script.js` | Theme persistence (`mcq_theme`), quiz state management, OpenTDB & optional Sanity fetching, local `sampleQuestions` fallback, total/per-question timers, scoring, and answer review |
| `assets/logo.png` | BGS Studios brand logo (`656x587` PNG) used in the header badge and loading modal |
| `.gitignore` | Ignore rules for `node_modules/`, `.env`, `.DS_Store`, `dist/`, `.idea/`, and `.vscode/` |

## Running Locally

Run any static HTTP server from inside this `website/` directory so relative asset paths (`css/styles.css`, `js/script.js`, `assets/logo.png`) resolve cleanly:

```bash
# Python 3
python -m http.server 8000

# Node.js
npx live-server --port=8000
```

You can also open `index.html` directly in a browser, or use the VS Code Live Server extension (configured on port `5501` in `../.vscode/settings.json`).

## Question Sources (`js/script.js`)

1. **Sanity CMS (Optional):** Configured via `SANITY_CONFIG` (`projectId` is empty `""` by default).
2. **Open Trivia Database (`OPENTDB_URLS`):** Fetches multiple-choice questions (`category=18` Computer Science first, falling back to any-category difficulty queries).
3. **Offline Fallback (`sampleQuestions`):** 3 built-in HTML/CSS/JavaScript questions repeated via `buildQuestions()` whenever remote requests fail, are cancelled, or return fewer items than requested.
