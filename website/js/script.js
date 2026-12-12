// Clean, working MCQ script
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("year").textContent = new Date().getFullYear();
  let currentQuizAttemptId = 0;
  const sampleQuestions = [
    {
      id: "q1",
      question: "Which HTML element is used to define important text?",
      choices: ["<strong>", "<b>", "<em>", "<i>"],
      answer: 0,
    },
    {
      id: "q2",
      question: "Which CSS property controls the text size?",
      choices: ["font-style", "text-size", "font-size", "text-style"],
      answer: 2,
    },
    {
      id: "q3",
      question: "Which JavaScript method is used to parse a JSON string?",
      choices: [
        "JSON.parse()",
        "JSON.stringify()",
        "JSON.convert()",
        "JSON.toObject()",
      ],
      answer: 0,
    },
  ];

  const state = {
    questions: [],
    current: 0,
    selections: {},
    duration: 60,
    timerId: null,
    timeLeft: 0,
    selectedDifficulty: null,
  };

  const SANITY_CONFIG = { projectId: "", dataset: "production" };

  function buildQuestions(pool, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const src = pool[i % pool.length];
      out.push(Object.assign({}, src, { id: `${src.id}_${i}` }));
    }
    return out;
  }

  const OPENTDB_URLS = {
    withCategory: {
      easy: "https://opentdb.com/api.php?amount=40&category=18&difficulty=easy&type=multiple",
      medium:
        "https://opentdb.com/api.php?amount=50&category=18&difficulty=medium&type=multiple",
      hard: "https://opentdb.com/api.php?amount=35&category=18&difficulty=hard&type=multiple",
    },
    difficultyOnly: {
      easy: "https://opentdb.com/api.php?amount=40&difficulty=easy&type=multiple",
      medium:
        "https://opentdb.com/api.php?amount=50&difficulty=medium&type=multiple",
      hard: "https://opentdb.com/api.php?amount=35&difficulty=hard&type=multiple",
    },
  };

  async function fetchFromOpenTDB(difficulty, count, timeoutMs = 4000) {
    const decodeHtml = (s) => {
      const t = document.createElement("textarea");
      t.innerHTML = s || "";
      return t.value;
    };
    const doFetch = async (url) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(id);
        if (!res.ok) return { ok: false };
        const json = await res.json();
        return { ok: true, json };
      } catch (e) {
        clearTimeout(id);
        return { ok: false, err: e };
      } finally {
        clearTimeout(id);
      }
    };

    let attempt = await doFetch(
      OPENTDB_URLS.withCategory[difficulty] || OPENTDB_URLS.withCategory.easy
    );
    if (
      !(
        attempt.ok &&
        attempt.json &&
        attempt.json.response_code === 0 &&
        Array.isArray(attempt.json.results) &&
        attempt.json.results.length > 0
      )
    ) {
      attempt = await doFetch(
        OPENTDB_URLS.difficultyOnly[difficulty] ||
          OPENTDB_URLS.difficultyOnly.easy
      );
    }
    if (!attempt || !attempt.ok || !attempt.json) return null;
    const json = attempt.json;
    if (json.response_code !== 0) return [];

    const out = json.results.map((r, i) => {
      const question = decodeHtml(r.question);
      const correct = decodeHtml(r.correct_answer);
      const incorrect = (r.incorrect_answers || []).map(decodeHtml);
      const choices = [...incorrect, correct];
      for (let k = choices.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1));
        [choices[k], choices[j]] = [choices[j], choices[k]];
      }
      const answer = Math.max(0, choices.indexOf(correct));
      return {
        id: `opentdb_${difficulty}_${i}_${Date.now()}`,
        question,
        choices,
        answer,
      };
    });

    const sliced = out.slice(0, count);
    if (sliced.length < count)
      return sliced.concat(
        buildQuestions(sampleQuestions, count - sliced.length)
      );
    return sliced;
  }

  async function fetchMcqsFromSanity(difficulty, count, timeoutMs = 4000) {
    if (!SANITY_CONFIG.projectId) return null;
    const types = ["cseMcq", "mcq", "question", "cseQuestion", "post"];
    const typeFilter = `[_type in ${JSON.stringify(types)}${
      difficulty ? " && difficulty == $diff" : ""
    }]`;
    const query = `*${typeFilter}[0...${count}] { _id, title, question, stem, options[], choices[], answers, answer, answerIndex, difficulty }`;
    const url = `https://${
      SANITY_CONFIG.projectId
    }.api.sanity.io/v2021-10-21/data/query/${
      SANITY_CONFIG.dataset
    }?query=${encodeURIComponent(query)}`;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(id);
      if (!res.ok) return null;
      const json = await res.json();
      const results = json.result;
      if (!results || !results.length) return [];
      return results.map((doc, i) => {
        const qText = doc.question || doc.title || doc.stem || "(no question)";
        const choices = (
          doc.options && Array.isArray(doc.options)
            ? doc.options
            : doc.choices && Array.isArray(doc.choices)
            ? doc.choices
            : []
        ).map((c) => (typeof c === "string" ? c : (c && c.text) || String(c)));
        let answerIndex = -1;
        if (typeof doc.answerIndex === "number") answerIndex = doc.answerIndex;
        else if (typeof doc.answer === "number") answerIndex = doc.answer;
        else if (typeof doc.answer === "string" && choices.length)
          answerIndex = choices.indexOf(doc.answer);
        else if (
          Array.isArray(doc.answers) &&
          doc.answers.length &&
          typeof doc.answers[0] === "string" &&
          choices.length
        )
          answerIndex = choices.indexOf(doc.answers[0]);
        const finalChoices = choices.length
          ? choices
          : ["Option A", "Option B", "Option C", "Option D"];
        if (answerIndex < 0 || answerIndex >= finalChoices.length)
          answerIndex = 0;
        return {
          id: doc._id || `sanity_${i}`,
          question: qText,
          choices: finalChoices,
          answer: answerIndex,
        };
      });
    } catch (err) {
      if (err.name === "AbortError") return null;
      return null;
    } finally {
      clearTimeout(id);
    }
  }

  // Elements
  const themeToggle = document.getElementById("themeToggle");
  const btnGenerate = document.getElementById("btnGenerate");
  const startQuizBtn = document.getElementById("startQuizBtn");
  const startScreen = document.getElementById("startScreen");
  const quizApp = document.getElementById("quizApp");
  const quizStage = document.getElementById("quizStage");
  const diffButtons = Array.from(document.querySelectorAll(".diffBtn"));
  const qCountInput = document.getElementById("qCount");
  const decCountBtn = document.getElementById("decCount");
  const incCountBtn = document.getElementById("incCount");
  const presetChips = Array.from(document.querySelectorAll(".preset-chip"));
  const summaryDiff = document.getElementById("summaryDiff");
  const summaryTime = document.getElementById("summaryTime");
  const activeDiffBadge = document.getElementById("activeDiffBadge");
  const resetBtn = document.getElementById("resetBtn");
  const loaderWrap = document.getElementById("loaderWrap");
  const overlayPanel = document.getElementById("overlayPanel");
  const retryBtn = document.getElementById("retryBtn");
  const cancelBtn = document.getElementById("cancelBtn");
  const questionText = document.getElementById("questionText");
  const choicesEl = document.getElementById("choices");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const submitBtn = document.getElementById("submitBtn");
  const currentNum = document.getElementById("currentNum");
  const totalNum = document.getElementById("totalNum");
  const timerEl = document.getElementById("timer");
  const timerPill = document.querySelector(".timer-pill");
  const resultEl = document.getElementById("result");
  const diagLogs = document.getElementById("diagLogs");

  function logDiag(msg) {
    try {
      const now = new Date().toISOString();
      const line = `[${now}] ${msg}\n`;
      if (diagLogs) diagLogs.textContent = line + (diagLogs.textContent || "");
      console.log("[DIAG]", msg);
    } catch (e) {}
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setGenerateButtonsDisabled(disabled) {
    if (btnGenerate) btnGenerate.disabled = disabled;
    if (startQuizBtn) startQuizBtn.disabled = disabled;
  }

  function setGenerateButtonLabels(text) {
    const navLabel = btnGenerate ? btnGenerate.querySelector(".btnLabel") : null;
    if (navLabel) navLabel.textContent = text;
    const cardLabel = startQuizBtn
      ? startQuizBtn.querySelector(".startCtaLabel")
      : null;
    if (cardLabel) cardLabel.textContent = text;
  }

  function applyTheme(theme, disableTransitions = false) {
    const rootEl = document.documentElement;
    if (disableTransitions) {
      rootEl.classList.add("theme-switching");
    }
    const nextTheme = theme === "dark" ? "dark" : "light";
    rootEl.setAttribute("data-theme", nextTheme);
    if (themeToggle) {
      const isDark = nextTheme === "dark";
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.setAttribute(
        "aria-label",
        isDark ? "Switch to light mode" : "Switch to dark mode"
      );
      const labelEl = themeToggle.querySelector(".theme-label");
      if (labelEl) labelEl.textContent = isDark ? "Light" : "Dark";
    }
    try {
      localStorage.setItem("mcq_theme", nextTheme);
    } catch (e) {}
    if (disableTransitions) {
      void rootEl.offsetHeight;
      rootEl.classList.remove("theme-switching");
    }
  }

  applyTheme(
    document.documentElement.getAttribute("data-theme") === "dark"
      ? "dark"
      : "light",
    false
  );

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const current =
        document.documentElement.getAttribute("data-theme") === "dark"
          ? "dark"
          : "light";
      applyTheme(current === "dark" ? "light" : "dark", true);
    });
  }

  // Question count stepper & presets
  function syncCountUI(rawValue, commitInput = true) {
    const parsed = parseInt(rawValue, 10);
    const clamped = Number.isNaN(parsed)
      ? 3
      : Math.max(1, Math.min(30, parsed));
    if (commitInput && qCountInput) qCountInput.value = String(clamped);
    presetChips.forEach((chip) => {
      chip.classList.toggle("active", Number(chip.dataset.count) === clamped);
    });
    if (summaryTime) {
      summaryTime.textContent = formatTime(getDurationForQuestions(clamped));
    }
  }

  if (decCountBtn && qCountInput) {
    decCountBtn.addEventListener("click", () => {
      const current = parseInt(qCountInput.value || "3", 10) || 3;
      syncCountUI(Math.max(1, current - 1), true);
    });
  }

  if (incCountBtn && qCountInput) {
    incCountBtn.addEventListener("click", () => {
      const current = parseInt(qCountInput.value || "3", 10) || 3;
      syncCountUI(Math.min(30, current + 1), true);
    });
  }

  presetChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      syncCountUI(chip.dataset.count, true);
    });
  });

  if (qCountInput) {
    qCountInput.addEventListener("input", () => {
      if (qCountInput.value.trim() !== "") {
        syncCountUI(qCountInput.value, false);
      }
    });
    qCountInput.addEventListener("change", () => {
      syncCountUI(qCountInput.value, true);
    });
  }

  // Retry wiring
  let __retryResolve = null;
  let __retryRequested = false;
  if (retryBtn) {
    retryBtn.addEventListener("click", () => {
      __retryRequested = true;
      if (__retryResolve) __retryResolve();
    });
  }
  if (cancelBtn) {
    cancelBtn.addEventListener("click", () => {
      __retryRequested = false;
      if (__retryResolve) __retryResolve();
    });
  }

  // Difficulty buttons
  diffButtons.forEach((btn) =>
    btn.addEventListener("click", (e) => {
      const diff = e.currentTarget.dataset.diff;
      state.selectedDifficulty = diff;
      diffButtons.forEach((b) => b.classList.remove("selected"));
      e.currentTarget.classList.add("selected");
      startScreen.classList.remove("selection-error");
      if (summaryDiff) {
        summaryDiff.textContent = diff;
        summaryDiff.classList.remove("muted");
      }
      setGenerateButtonLabels("Start Quiz");
    })
  );

  if (startQuizBtn) {
    startQuizBtn.addEventListener("click", () => {
      if (btnGenerate) btnGenerate.click();
    });
  }

  // Timer and UI helpers
  let questionTimerId = null;
  let questionTimeLeft = 0;
  const timerProgressEl = document.getElementById("timerProgress");
  const questionTimerText = document.getElementById("questionTimerText");

  function startQuestionTimer(seconds) {
    stopQuestionTimer();
    questionTimeLeft = Math.max(5, Math.floor(seconds));
    if (questionTimerText) {
      questionTimerText.textContent = String(questionTimeLeft);
    }
    const circumference = 2 * Math.PI * 20;
    if (timerProgressEl) {
      timerProgressEl.style.strokeDasharray = String(circumference);
      timerProgressEl.style.strokeDashoffset = "0";
      timerProgressEl.style.stroke = "var(--accent)";
    }
    const startTs = Date.now();
    questionTimerId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTs) / 1000);
      const left = Math.max(0, questionTimeLeft - elapsed);
      if (questionTimerText) questionTimerText.textContent = String(left);
      if (timerProgressEl) {
        const pct = left / Math.max(1, questionTimeLeft);
        const offset = Math.round((1 - pct) * circumference);
        timerProgressEl.style.strokeDashoffset = String(offset);
        if (pct <= 0.18) {
          timerProgressEl.style.stroke = "var(--danger)";
        } else if (pct <= 0.4) {
          timerProgressEl.style.stroke = "var(--warning)";
        } else {
          timerProgressEl.style.stroke = "var(--accent)";
        }
      }
      if (left <= 0) {
        stopQuestionTimer();
        if (state.current < state.questions.length - 1) {
          state.current += 1;
          updateUI();
        }
      }
    }, 250);
  }

  function stopQuestionTimer() {
    if (questionTimerId) clearInterval(questionTimerId);
    questionTimerId = null;
  }

  function startTimer() {
    clearInterval(state.timerId);
    if (timerPill) timerPill.classList.toggle("low", state.timeLeft <= 30);
    timerEl.textContent = formatTime(state.timeLeft);
    state.timerId = setInterval(() => {
      state.timeLeft = Math.max(0, state.timeLeft - 1);
      timerEl.textContent = formatTime(state.timeLeft);
      if (timerPill) timerPill.classList.toggle("low", state.timeLeft <= 30);
      if (state.timeLeft <= 0) {
        clearInterval(state.timerId);
        submitQuiz();
      }
    }, 1000);
  }

  function formatTime(sec) {
    const safeSec = Math.max(0, Math.floor(sec));
    const m = Math.floor(safeSec / 60)
      .toString()
      .padStart(2, "0");
    const s = Math.floor(safeSec % 60)
      .toString()
      .padStart(2, "0");
    return `${m}:${s}`;
  }

  function getDurationForQuestions(numQuestions) {
    if (numQuestions >= 0 && numQuestions <= 3) {
      return 3 * 60;
    } else if (numQuestions > 3 && numQuestions <= 5) {
      return 5 * 60;
    } else if (numQuestions > 5 && numQuestions <= 10) {
      return 10 * 60;
    } else if (numQuestions > 10 && numQuestions <= 20) {
      return 20 * 60;
    } else {
      return 30 * 60;
    }
  }

  function startQuiz(questions, durationSeconds) {
    if (quizApp) quizApp.hidden = false;
    if (quizStage) quizStage.hidden = false;
    if (resultEl) {
      resultEl.hidden = true;
      resultEl.innerHTML = "";
    }
    const diff = state.selectedDifficulty || "medium";
    if (activeDiffBadge) {
      activeDiffBadge.textContent = diff;
      activeDiffBadge.className = `diff-badge ${diff}`;
    }
    if (timerPill) timerPill.classList.remove("low");
    state.questions = questions.slice();
    state.current = 0;
    state.selections = {};
    state.duration = durationSeconds || 60;
    state.timeLeft = state.duration;
    totalNum.textContent = state.questions.length;
    updateUI();
    startTimer();
  }

  function updateUI() {
    const q = state.questions[state.current];
    currentNum.textContent = state.current + 1;
    questionText.textContent = q ? q.question : "No question";
    choicesEl.innerHTML = "";
    const total = state.questions.length || 1;
    const pct = Math.round(((state.current + 1) / total) * 100);
    const pb = document.getElementById("progressBar");
    if (pb) pb.style.width = pct + "%";

    if (!q) {
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      submitBtn.disabled = true;
      return;
    }

    q.choices.forEach((c, idx) => {
      const li = document.createElement("li");
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      li.dataset.index = String(idx);
      const isSelected = state.selections[q.id] === idx;
      li.setAttribute("aria-pressed", String(isSelected));
      if (isSelected) li.classList.add("selected");

      const letterEl = document.createElement("span");
      letterEl.className = "choice-letter";
      letterEl.textContent = String.fromCharCode(65 + idx);

      const textEl = document.createElement("span");
      textEl.className = "choice-text";
      textEl.textContent = c;

      const radioEl = document.createElement("span");
      radioEl.className = "choice-radio";
      radioEl.setAttribute("aria-hidden", "true");

      li.append(letterEl, textEl, radioEl);

      li.addEventListener("click", () => selectChoice(q.id, idx));
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectChoice(q.id, idx);
        }
      });
      choicesEl.appendChild(li);
    });

    prevBtn.disabled = state.current === 0;
    nextBtn.disabled = state.current === state.questions.length - 1;
    submitBtn.disabled =
      Object.keys(state.selections).length !== state.questions.length;

    const per = Math.max(
      8,
      Math.floor(state.duration / Math.max(1, state.questions.length))
    );
    startQuestionTimer(per);
  }

  function selectChoice(qid, idx) {
    state.selections[qid] = idx;
    const items = choicesEl.querySelectorAll("li");
    items.forEach((li, i) => {
      const selected = i === idx;
      li.classList.toggle("selected", selected);
      li.setAttribute("aria-pressed", String(selected));
    });
    submitBtn.disabled =
      Object.keys(state.selections).length !== state.questions.length;
  }

  prevBtn.addEventListener("click", () => {
    if (state.current > 0) {
      state.current -= 1;
      updateUI();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (state.current < state.questions.length - 1) {
      state.current += 1;
      updateUI();
    }
  });

  submitBtn.addEventListener("click", () => submitQuiz());

  const difficultyMap = {
    easy: { questions: sampleQuestions },
    medium: { questions: sampleQuestions },
    hard: { questions: sampleQuestions },
  };

  // Generate button flow
  btnGenerate.addEventListener("click", () => {
    if (!state.selectedDifficulty) {
      startScreen.classList.add("pulse");
      startScreen.classList.add("selection-error");
      setTimeout(() => {
        startScreen.classList.remove("pulse");
      }, 650);
      return;
    }

    currentQuizAttemptId++;
    const thisAttemptId = currentQuizAttemptId;

    const cfg = difficultyMap[state.selectedDifficulty] || difficultyMap.medium;
    const count = Math.max(
      1,
      Math.min(30, parseInt(qCountInput.value || "3", 10) || 3)
    );
    syncCountUI(count, true);
    const duration = getDurationForQuestions(count);

    clearInterval(state.timerId);
    stopQuestionTimer();

    startScreen.hidden = true;
    if (quizApp) quizApp.hidden = true;
    if (resultEl) {
      resultEl.hidden = true;
      resultEl.innerHTML = "";
    }
    if (overlayPanel) overlayPanel.hidden = true;
    if (loaderWrap) loaderWrap.hidden = false;

    (async () => {
      const LOAD_MS = 6000;
      const startTs = Date.now();
      const showRetry = () => {
        if (overlayPanel) overlayPanel.hidden = false;
      };
      const hideRetry = () => {
        if (overlayPanel) overlayPanel.hidden = true;
      };
      const waitForUser = () =>
        new Promise((res) => {
          __retryResolve = res;
        });

      const doFetchAttempt = async () => {
        let remote = null;
        if (SANITY_CONFIG.projectId) {
          remote = await fetchMcqsFromSanity(
            state.selectedDifficulty,
            count,
            LOAD_MS
          );
        }
        if (!remote || (Array.isArray(remote) && remote.length === 0)) {
          const ot = await fetchFromOpenTDB(
            state.selectedDifficulty,
            count,
            LOAD_MS
          );
          if (ot && ot.length) remote = ot;
        }
        return remote;
      };

      try {
        setGenerateButtonsDisabled(true);
        logDiag("Start fetch");
        const fetchPromise = doFetchAttempt();
        const timeoutPromise = new Promise((res) => setTimeout(res, LOAD_MS));
        const race = await Promise.race([
          fetchPromise.then((r) => ({ type: "done", value: r })),
          timeoutPromise.then(() => ({ type: "timeout" })),
        ]);

        if (thisAttemptId !== currentQuizAttemptId) return;

        if (race.type === "done") {
          const remote = race.value;
          if (remote && remote.length) startQuiz(remote, duration);
          else startQuiz(buildQuestions(cfg.questions, count), duration);
        } else {
          showRetry();
          const winner = await Promise.race([
            fetchPromise.then((r) => ({ type: "done", value: r })),
            waitForUser().then(() => ({ type: "user" })),
          ]);
          hideRetry();
          if (thisAttemptId !== currentQuizAttemptId) return;

          if (winner.type === "done") {
            const remote = winner.value;
            if (remote && remote.length) {
              startQuiz(remote, duration);
              return;
            }
            startQuiz(buildQuestions(cfg.questions, count), duration);
            return;
          }
          const userWantsRetry = !!__retryRequested;
          __retryRequested = false;
          __retryResolve = null;
          if (userWantsRetry) {
            const second = await doFetchAttempt();
            if (thisAttemptId !== currentQuizAttemptId) return;
            if (second && second.length) {
              startQuiz(second, duration);
              return;
            }
          }
          startQuiz(buildQuestions(cfg.questions, count), duration);
        }
      } catch (err) {
        console.warn("Fetch error", err);
        if (thisAttemptId === currentQuizAttemptId) {
          startQuiz(buildQuestions(cfg.questions, count), duration);
        }
      } finally {
        const elapsed = Date.now() - startTs;
        const remaining = Math.max(0, LOAD_MS - elapsed);
        await new Promise((r) => setTimeout(r, remaining));

        if (thisAttemptId === currentQuizAttemptId) {
          if (loaderWrap) loaderWrap.hidden = true;
          setGenerateButtonsDisabled(false);
        }
      }
    })();
  });

  resetBtn.addEventListener("click", () => {
    currentQuizAttemptId++;
    clearInterval(state.timerId);
    stopQuestionTimer();
    state.questions = [];
    state.selections = {};
    state.current = 0;
    state.timeLeft = 0;
    if (loaderWrap) loaderWrap.hidden = true;
    if (overlayPanel) overlayPanel.hidden = true;
    setGenerateButtonsDisabled(false);
    if (timerPill) timerPill.classList.remove("low");
    totalNum.textContent = "0";
    currentNum.textContent = "0";
    timerEl.textContent = formatTime(0);
    if (quizStage) quizStage.hidden = false;
    resultEl.hidden = true;
    resultEl.innerHTML = "";
    quizApp.hidden = true;
    startScreen.hidden = false;
    setGenerateButtonLabels(
      state.selectedDifficulty ? "Start Quiz" : "Generate Quiz"
    );
  });

  function submitQuiz() {
    clearInterval(state.timerId);
    stopQuestionTimer();

    const total = state.questions.length;
    let correct = 0;
    const reviewHtml = state.questions
      .map((q, i) => {
        const userIdx = state.selections[q.id];
        const correctIdx = q.answer;
        const userAnswer =
          userIdx !== undefined ? q.choices[userIdx] : "No answer selected";
        const correctAnswer = q.choices[correctIdx];
        const isCorrect = userIdx === correctIdx;

        if (isCorrect) correct += 1;

        if (isCorrect) {
          return `
            <div class="answer-item">
              <div class="answer-head">
                <p class="question">${i + 1}. ${escapeHtml(q.question)}</p>
                <span class="answer-badge correct">Correct</span>
              </div>
              <p class="your-answer correct">Your answer: ${escapeHtml(
                userAnswer
              )}</p>
            </div>
          `;
        }
        return `
          <div class="answer-item is-incorrect">
            <div class="answer-head">
              <p class="question">${i + 1}. ${escapeHtml(q.question)}</p>
              <span class="answer-badge incorrect">Incorrect</span>
            </div>
            <p class="your-answer incorrect">Your answer: ${escapeHtml(
              userAnswer
            )}</p>
            <p class="correct-answer">Correct answer: ${escapeHtml(
              correctAnswer
            )}</p>
          </div>
        `;
      })
      .join("");

    const incorrect = Math.max(0, total - correct);
    const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
    let message = "Good Effort!";
    let scoreClass = "score-visual mid";

    if (percentage === 100) {
      message = "Perfect Score!";
      scoreClass = "score-visual";
    } else if (percentage >= 70) {
      message = "Great Job!";
      scoreClass = "score-visual";
    } else if (percentage < 40) {
      message = "Keep Practicing!";
      scoreClass = "score-visual low";
    }

    if (quizStage) quizStage.hidden = true;
    resultEl.hidden = false;
    resultEl.innerHTML = `
      <div class="result-card">
        <h1>Quiz Complete</h1>
        <div class="${scoreClass}">${correct}/${total}</div>
        <p class="performance-message">${message}</p>

        <div class="result-stats">
          <span>Accuracy <strong>${percentage}%</strong></span>
          <span>Correct <strong>${correct}</strong></span>
          <span>Incorrect <strong>${incorrect}</strong></span>
        </div>

        <div class="cta-buttons">
          <button id="homeBtn" type="button" class="btn secondary cta-secondary">Home</button>
          <button id="retryBtnNew" type="button" class="btn primary cta-primary">Retry Quiz</button>
        </div>

        <button type="button" class="review-toggle" id="reviewToggleBtn" aria-expanded="false">
          Review Answers (${total})
        </button>

        <div class="answers-list" id="reviewSection" hidden>
          ${reviewHtml}
        </div>
      </div>
    `;

    document.getElementById("retryBtnNew").addEventListener("click", () => {
      startQuiz(state.questions, state.duration);
    });
    document.getElementById("homeBtn").addEventListener("click", () => {
      if (resetBtn) resetBtn.click();
    });
    document
      .getElementById("reviewToggleBtn")
      .addEventListener("click", () => toggleReview(total));

    prevBtn.disabled = true;
    nextBtn.disabled = true;
    submitBtn.disabled = true;
  }

  function toggleReview(total) {
    const reviewSection = document.getElementById("reviewSection");
    const toggleButton = document.getElementById("reviewToggleBtn");
    if (!reviewSection || !toggleButton) return;

    const isHidden = reviewSection.hidden;
    reviewSection.hidden = !isHidden;
    toggleButton.setAttribute("aria-expanded", String(isHidden));
    toggleButton.textContent = isHidden
      ? "Hide Answers"
      : `Review Answers (${total})`;
  }

  // Initialize summary display on load
  syncCountUI(qCountInput ? qCountInput.value : 3, true);
});
