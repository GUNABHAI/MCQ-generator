# MCQ Test — BGS Studios

A lightweight, responsive multiple-choice quiz web application built with vanilla HTML5, CSS3, and ES6+ JavaScript. Users can configure difficulty and question counts, take timed assessments with per-question and overall countdowns, and review detailed answer breakdowns upon completion.

## Features

- **Configurable Quiz Setup**
  - Select from three difficulty levels: **Easy**, **Medium**, and **Hard**.
  - Choose **1 to 30 questions** using the numeric input, `−`/`+` stepper buttons, or quick preset chips (`3`, `5`, `10`, `20`).
  - Live session preview displaying the selected difficulty and calculated total time limit before starting.
  - Inline validation alert (`#diffErrorHint`) if the user attempts to start without choosing a difficulty.
- **Multi-Source Question Loading with Resilient Fallback**
  - Optional **Sanity.io** GROQ query support (`SANITY_CONFIG`).
  - **Open Trivia Database (OpenTDB)** API integration prioritizing Computer Science questions (`category=18`), with automatic fallback to difficulty-only OpenTDB queries.
  - HTML entity decoding and Fisher-Yates choice shuffling for fetched questions.
  - Built-in local fallback question set (`sampleQuestions`) ensuring the quiz remains functional offline or if remote APIs fail/time out.
  - Slow-network prompt (`#overlayPanel`) after 6 seconds (`LOAD_MS = 6000`) allowing the user to **Retry** or **Use Offline Set**.
- **Dual Timer & Progress Tracking**
  - **Per-question countdown ring** (`#timerProgress`, `#questionTimerText`) calculated as `Math.max(8, Math.floor(duration / count))` seconds, changing color as time runs low and automatically advancing to the next question when time expires (prior to the final question).
  - **Total quiz timer** (`#timer`) with low-time warning styling at `<= 30` seconds and automatic quiz submission at `00:00`.
  - Visual progress bar (`#progressBar`) and question counter (`Question X / Y`).
- **Theme & Accessibility**
  - Interactive **Light / Dark mode toggle** (`#themeToggle`) in the header with `localStorage` (`mcq_theme`) persistence and zero-flash pre-paint restoration.
  - Keyboard-navigable option selection (`Enter` or `Space`) with `A`–`D` labels and radio indicators.
  - `Previous`, `Next`, `Submit Quiz` (enabled once all questions are answered), and `Reset` controls.
  - Results dashboard displaying score, accuracy percentage, correct/incorrect counts, performance feedback, `Home` and `Retry Quiz` actions, and an expandable answer-by-answer review (`#reviewSection`).

## Tech Stack

- **Markup:** Semantic HTML5
- **Styling:** CSS3 (light/dark frosted-glass CSS custom properties, `backdrop-filter` glass components, animated ambient gradients, Flexbox, Grid, responsive media queries, `prefers-reduced-motion` support)
- **Logic:** Vanilla JavaScript (ES6+, Fetch API, `AbortController`, `localStorage`, DOM APIs)
- **Typography:** Google Fonts (`Plus Jakarta Sans` for headings, `Inter` for UI copy, `JetBrains Mono` for timers and scores) with system font fallbacks
- **External APIs (Client-Side):**
  - [Open Trivia Database API](https://opentdb.com/) (`opentdb.com`)
  - [Sanity Content Lake Query API](https://www.sanity.io/) (optional, unconfigured by default)

Zero build tools, bundlers, or runtime npm dependencies are required.

## Repository Structure

```text
MCQ-generator/
├── .vscode/
│   └── settings.json         # VS Code Live Server configuration (port 5501)
├── README.md                 # Repository documentation
└── website/
    ├── .gitignore            # Ignores node_modules/, .env, .DS_Store, dist/, .idea/, .vscode/
    ├── README.md             # Frontend directory guide
    ├── index.html            # Application markup (header, setup, quiz, loader, results, footer)
    ├── assets/
    │   └── logo.png          # BGS Studios brand logo (656x587 PNG)
    ├── css/
    │   └── styles.css        # Light & dark frosted-glass design tokens, components, and responsive rules
    └── js/
        └── script.js         # State management, API fetching, timers, scoring, and DOM updates
```

## Architecture & Question Resolution Flow

When a user clicks **Generate Quiz** / **Start Quiz** in `website/js/script.js`:

1. **Validation:** Ensures `state.selectedDifficulty` is set (`easy`, `medium`, or `hard`).
2. **Attempt Tracking:** Increments `currentQuizAttemptId` so stale async requests from cancelled/reset attempts are ignored.
3. **Question Fetching (`doFetchAttempt`):**
   - If `SANITY_CONFIG.projectId` is non-empty, `fetchMcqsFromSanity()` queries `https://<projectId>.api.sanity.io/v2021-10-21/data/query/<dataset>` for documents with `_type` in `["cseMcq", "mcq", "question", "cseQuestion", "post"]`.
   - If Sanity is unconfigured or returns no questions, `fetchFromOpenTDB()` requests `type=multiple` questions from OpenTDB (`category=18` first: 40 easy / 50 medium / 35 hard, then category-less fallback).
   - If OpenTDB returns fewer items than requested, the remainder is padded using `buildQuestions(sampleQuestions, remaining)`.
   - If fetching exceeds `LOAD_MS` (6000 ms), `#overlayPanel` prompts the user to retry or fall back to local questions.
   - If offline or all remote attempts fail, `buildQuestions(sampleQuestions, count)` supplies the built-in HTML/CSS/JS questions.

## Timer & Scoring Rules

### Quiz Duration (`getDurationForQuestions`)

| Question Count          | Total Time Limit     |
| ----------------------- | -------------------- |
| `1` – `3`               | `03:00` (3 minutes)  |
| `4` – `5`               | `05:00` (5 minutes)  |
| `6` – `10`              | `10:00` (10 minutes) |
| `11` – `20`             | `20:00` (20 minutes) |
| `21` – `30` (or `> 20`) | `30:00` (30 minutes) |

### Performance Feedback (`submitQuiz`)

| Accuracy      | Displayed Message  |
| ------------- | ------------------ |
| `100%`        | `Perfect Score!`   |
| `70%` – `99%` | `Great Job!`       |
| `40%` – `69%` | `Good Effort!`     |
| `< 40%`       | `Keep Practicing!` |

## Getting Started

1. Clone the repository:

   ```bash
   git clone https://github.com/GUNABHAI/MCQ-generator.git
   cd MCQ-generator
   ```

2. Serve the `website/` directory using any static server (or open `website/index.html` directly in your browser):
   - **Python 3:**

     ```bash
     cd website
     python -m http.server 8000
     ```

   - **Node.js (`live-server`):**

     ```bash
     cd website
     npx live-server --port=8000
     ```

   - **VS Code Live Server:** Open the repository in VS Code and launch Live Server (configured for port `5501` in `.vscode/settings.json`).

3. Open the local URL in your browser (for example, `http://localhost:8000` or `http://127.0.0.1:5501/website/`).

## Configuration

To source custom questions from a Sanity.io project instead of OpenTDB, update `SANITY_CONFIG` in `website/js/script.js`:

```js
const SANITY_CONFIG = {
  projectId: "your-sanity-project-id",
  dataset: "production",
};
```

Sanity documents should match one of the queried `_type` values (`cseMcq`, `mcq`, `question`, `cseQuestion`, `post`) and include fields such as `question`/`title`/`stem`, `options`/`choices`, `answerIndex`/`answer`/`answers`, and `difficulty`.

## Author

**Bora Gunasekhar (BGS Studios)**

- GitHub: [github.com/gunasekharbora](https://github.com/gunasekharbora)
- LinkedIn: [linkedin.com/in/bora-gunasekhar-a7ba44373](https://www.linkedin.com/in/bora-gunasekhar-a7ba44373/)
- YouTube: [youtube.com/@ELITEX](https://www.youtube.com/channel/UCjmz7jTdnK28GJ8ektQrgeQ)
