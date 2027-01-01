import { LocalProblemRepository } from "./data/localRepo.js";
import { MISTAKE_TAGS, createAttemptRecord } from "./data/schema.js";
import { checkAnswer, generateQuadraticQuestion, summarizeAttempts } from "./domain/generator.js";
import {
  advanceStage,
  createInitialStageState,
  getStageProgressText,
} from "./domain/stage.js";
import { formatMathFragment, setMathText } from "./ui/mathFormat.js";
import { createPlantGauge } from "./ui/plantGauge.js";

const APP_NAME = "MathTest";
const USER_ID = "guest-local";
const STORAGE_KEYS = {
  settings: "mathtest_settings_v1",
  visibleTabs: "mathtest_visible_tabs_v1",
};

const repo = new LocalProblemRepository();

const pick = (...selectors) => {
  for (const sel of selectors) {
    const node = document.querySelector(sel);
    if (node) return node;
  }
  return null;
};

const el = {
  appTitle: pick(".app-title", "#app-title"),
  menuToggleBtn: pick("#menuToggleBtn", "#menu-toggle-btn"),
  drawer: pick("#settingsDrawer", "#settings-drawer"),
  backdrop: pick("#drawerBackdrop", "#drawer-backdrop"),
  closeDrawerBtn: pick("#closeDrawerBtn", "#close-drawer-btn"),
  toggleReason: pick("#toggleReason", "#toggle-reason"),
  toggleCollapse: pick("#toggleCollapse", "#toggle-collapse"),
  studyModeSelect: pick("#studyModeSelect", "#study-mode-select"),
  tabCustomizeList: pick("#tabCustomizeList", "#tab-customize-list"),
  folderTabs: pick("#folderTabs", "#folder-tabs"),
  topicCard: pick("#topicCard", "#topic-card"),
  formulaBox: pick("#formulaBox", "#formula-box"),
  formulaTitle: pick("#formulaTitle", "#formula-title"),
  formulaExpr: pick("#formulaExpr", "#formula-expr"),
  formulaDesc: pick("#formulaDesc", "#formula-desc"),
  plantArea: pick("#plantArea", "#plant-area"),
  plantLevelLabel: pick("#plantLevelLabel", "#plant-level-label"),
  plantCountLabel: pick("#plantCountLabel", "#plant-count-label"),
  plantGaugeFill: pick("#plantGaugeFill", "#plant-gauge-fill"),
  stageStatus: pick("#stageStatus", "#stage-status"),
  clearBanner: pick("#clearBanner", "#clear-banner"),
  restartStageBtn: pick("#restartStageBtn", "#restart-stage-btn"),
  prompt: pick("#promptExpr", "#question-prompt"),
  questionText: pick("#questionText", "#question-text"),
  modeBadge: pick("#modeBadge", "#mode-badge"),
  answerForm: pick("#answerForm", "#answer-form"),
  answerInput: pick("#answerInput", "#answer-input"),
  keypadBar: pick("#keypadBar", "#keypad-bar"),
  submitBtn: pick("#submitBtn", "#submit-btn"),
  nextBtn: pick("#nextBtn", "#next-btn"),
  feedbackArea: pick("#feedbackArea", "#feedback-area"),
  feedbackText: pick("#feedbackText", "#feedback"),
  reasonRow: pick("#reasonRow", "#mistake-row"),
  reasonSelect: pick("#reasonSelect", "#mistake-select"),
  saveMistakeBtn: pick("#saveMistakeBtn", "#save-mistake-btn"),
  summary: pick("#summary"),
  historyList: pick("#reviewList", "#history-list"),
  openShortcutsBtn: pick("#openShortcutsBtn", "#open-shortcuts-btn"),
  shortcutsModal: pick("#shortcutsModal", "#shortcuts-modal"),
  closeShortcutsBtn: pick("#closeShortcutsBtn", "#close-shortcuts-btn"),
  exportBtn: pick("#exportJsonBtn", "#export-btn"),
  exportOutput: pick("#exportOutput", "#export-output"),
  openResetModalBtn: pick("#openResetModalBtn", "#open-reset-modal-btn"),
  resetModal: pick("#resetModal", "#reset-modal"),
  cancelResetBtn: pick("#cancelResetBtn", "#cancel-reset-btn"),
  confirmResetBtn: pick("#confirmResetBtn", "#confirm-reset-btn"),
};

const plantGauge = el.plantArea ? createPlantGauge(el.plantArea) : null;

const TAB_PALETTE = [
  { tabBg: "#dbeafe", accent: "#2563eb", soft: "#eff6ff", text: "#1e3a8a" },
  { tabBg: "#dcfce7", accent: "#16a34a", soft: "#f0fdf4", text: "#14532d" },
  { tabBg: "#fef3c7", accent: "#d97706", soft: "#fffbeb", text: "#78350f" },
  { tabBg: "#ede9fe", accent: "#7c3aed", soft: "#f5f3ff", text: "#4c1d95" },
];

const KEYPAD_PRESETS = {
  number: [{ label: "－", insert: "-" }],
  fraction: [
    { label: "－", insert: "-" },
    { label: "/", insert: "/" },
  ],
  power: [
    { label: "－", insert: "-" },
    { label: "²", insert: "^2" },
    { label: "/", insert: "/" },
  ],
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ストレージ上限や制限環境は無視
  }
}

function insertAtCursor(input, text) {
  if (!input || input.disabled) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + text + input.value.slice(end);
  const nextPos = start + text.length;
  input.focus();
  input.setSelectionRange(nextPos, nextPos);
}

function renderKeypad(question) {
  const bar = el.keypadBar;
  if (!bar) return;

  const presetKey = question?.keypad || "number";
  const buttons = [...(KEYPAD_PRESETS[presetKey] || KEYPAD_PRESETS.number)];
  if (question?.unit) {
    buttons.push({ label: question.unit, insert: question.unit });
  }

  bar.replaceChildren(
    ...buttons.map((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "keypad-btn";
      btn.textContent = item.label;
      btn.addEventListener("click", () => insertAtCursor(el.answerInput, item.insert));
      return btn;
    })
  );
}

let formulas = [];
let activeFormulaId = null;
let visibleFormulaIds = [];
let settings = {
  showReason: true,
  collapseFormula: false,
  mode: "fixed",
  ...loadJSON(STORAGE_KEYS.settings, {}),
};
let currentQuestion = null;
let pendingWrongRecord = null;
let latestAttemptId = null;
let stageState = createInitialStageState();

function initMistakeSelect() {
  if (!el.reasonSelect) return;
  const options = MISTAKE_TAGS.filter((t) => t.id !== "none").map(
    (t) => `<option value="${t.id}">${t.label}</option>`
  );
  el.reasonSelect.innerHTML = `<option value="">（未選択）</option>${options.join("")}`;
}

function getFormulaById(id) {
  return formulas.find((f) => f.id === id) || formulas[0] || null;
}

function getPaletteIndex(formulaId) {
  const idx = formulas.findIndex((f) => f.id === formulaId);
  return idx >= 0 ? idx % TAB_PALETTE.length : 0;
}

function applyTopicTheme(formulaId) {
  if (!el.topicCard) return;
  const palette = TAB_PALETTE[getPaletteIndex(formulaId)];
  el.topicCard.dataset.topic = formulaId || "";
  el.topicCard.style.setProperty("--accent", palette.accent);
  el.topicCard.style.setProperty("--accent-soft", palette.soft);
}

function renderTabs() {
  if (!el.folderTabs || formulas.length === 0) return;
  const activeList = formulas.filter((f) => visibleFormulaIds.includes(f.id));
  const list = activeList.length ? activeList : formulas;
  if (!list.some((f) => f.id === activeFormulaId)) {
    activeFormulaId = list[0].id;
  }

  el.folderTabs.replaceChildren(
    ...list.map((f) => {
      const palette = TAB_PALETTE[getPaletteIndex(f.id)];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = "folder-tab";
      btn.textContent = f.title;
      btn.setAttribute("aria-selected", String(f.id === activeFormulaId));
      btn.style.background = palette.tabBg;
      btn.style.color = palette.text;
      btn.style.borderColor = palette.accent;
      btn.addEventListener("click", () => {
        activeFormulaId = f.id;
        renderTabs();
        renderFormula();
        renderQuestion();
      });
      return btn;
    })
  );
  applyTopicTheme(activeFormulaId);
}

function renderTabCustomize() {
  if (!el.tabCustomizeList) return;
  el.tabCustomizeList.replaceChildren(
    ...formulas.map((f) => {
      const label = document.createElement("label");
      label.className = "toggle-row";
      const span = document.createElement("span");
      span.textContent = f.title;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = visibleFormulaIds.includes(f.id);
      cb.addEventListener("change", () => {
        const next = formulas
          .filter((item) => (item.id === f.id ? cb.checked : visibleFormulaIds.includes(item.id)))
          .map((item) => item.id);
        if (next.length === 0) {
          cb.checked = true;
          return;
        }
        visibleFormulaIds = next;
        saveJSON(STORAGE_KEYS.visibleTabs, visibleFormulaIds);
        renderTabs();
      });
      label.append(span, cb);
      return label;
    })
  );
}

function syncSettingsUI() {
  if (el.appTitle) el.appTitle.textContent = APP_NAME;
  document.title = APP_NAME;
  if (el.toggleReason) el.toggleReason.checked = Boolean(settings.showReason);
  if (el.toggleCollapse) el.toggleCollapse.checked = Boolean(settings.collapseFormula);
  if (el.studyModeSelect) el.studyModeSelect.value = settings.mode || "fixed";
  if (el.formulaBox) el.formulaBox.classList.toggle("collapsed", Boolean(settings.collapseFormula));
  if (el.modeBadge) {
    el.modeBadge.textContent = settings.mode === "random" ? "連続ランダム" : "タブ固定";
  }
  saveJSON(STORAGE_KEYS.settings, settings);
}

function renderDiscriminantSheet(formula) {
  const wrap = document.createElement("div");
  wrap.className = "formula-sheet";
  wrap.innerHTML = `
    <h3 class="formula-sheet-heading">${formula.title || "解の公式"}</h3>
    <div class="formula-eq-row">
      <span>ax<sup>2</sup> + bx + c = 0 (a ≠ 0) ⇒ x =</span>
      <span class="frac">
        <span class="frac-num">
          -b ±
          <span class="sqrt-wrap">
            <span class="sqrt-sign">√</span>
            <span class="sqrt-body">(b<sup>2</sup> - 4ac)</span>
          </span>
        </span>
        <span class="frac-den">2a</span>
      </span>
    </div>
    <p class="formula-note">二次方程式の解を判別するための式”判別式”の値を計算する。</p>
    <div class="formula-arrow" aria-hidden="true">⇓</div>
    <div class="discriminant-heading">
      <span>判別式</span>
      <span>D= b<sup>2</sup> - 4ac</span>
    </div>
    <div class="branch-wrap">
      <svg class="branch-brace-svg" viewBox="0 0 18 84" fill="none" aria-hidden="true">
        <path
          d="M16 2 C9 2 9 8 9 16 L9 34 C9 39 6 42 2 42 C6 42 9 45 9 50 L9 68 C9 76 9 82 16 82"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <div class="branch-list">
        <div class="branch-line"><span>D &gt; 0</span><span>：</span><span>異なる2つの実数解</span></div>
        <div class="branch-line"><span>D = 0</span><span>：</span><span>重解</span></div>
        <div class="branch-line"><span>D &lt; 0</span><span>：</span><span>実数解なし</span></div>
      </div>
    </div>
  `;
  return wrap;
}

function renderFormula() {
  const formula = getFormulaById(activeFormulaId);
  if (!formula) return;

  if (formula.id === "quad_formula" && el.formulaBox) {
    el.formulaBox.replaceChildren(renderDiscriminantSheet(formula));
    return;
  }

  if (el.formulaTitle && el.formulaExpr && el.formulaDesc) {
    el.formulaTitle.textContent = formula.title;
    setMathText(el.formulaExpr, formula.expression);
    setMathText(el.formulaDesc, formula.summary);
    return;
  }
  if (el.formulaBox) {
    const title = document.createElement("strong");
    title.textContent = formula.title;
    const code = document.createElement("code");
    setMathText(code, formula.expression);
    const summary = document.createElement("p");
    setMathText(summary, formula.summary);
    el.formulaBox.replaceChildren(title, code, summary);
  }
}

function renderStage() {
  const count = Number(stageState.correctCount || 0);
  const clamped = Math.max(0, Math.min(5, count));
  const isCleared = Boolean(stageState.isCleared && count >= 5);

  plantGauge?.setStage(clamped);

  if (el.plantLevelLabel) {
    el.plantLevelLabel.textContent = isCleared ? "CLEAR" : `Lv.${clamped}`;
  }
  if (el.plantCountLabel) {
    el.plantCountLabel.textContent = `${clamped} / 5 問正解`;
  }
  if (el.plantGaugeFill) {
    el.plantGaugeFill.style.width = `${(clamped / 5) * 100}%`;
  }
  if (el.stageStatus) {
    el.stageStatus.textContent = isCleared
      ? "CLEAR!（5 / 5 問正解で開花しました）"
      : getStageProgressText(stageState);
  }
  if (el.clearBanner) el.clearBanner.hidden = !isCleared;
}

function renderQuestion() {
  if (settings.mode === "random" && visibleFormulaIds.length > 0) {
    const idx = Math.floor(Math.random() * visibleFormulaIds.length);
    activeFormulaId = visibleFormulaIds[idx];
    renderTabs();
    renderFormula();
  }
  const formula = getFormulaById(activeFormulaId);
  if (!formula) return;

  currentQuestion = generateQuadraticQuestion(formula.id);
  pendingWrongRecord = null;
  latestAttemptId = null;

  if (el.feedbackArea) el.feedbackArea.hidden = true;
  if (el.reasonRow) {
    el.reasonRow.hidden = true;
    el.reasonRow.style.display = "none";
  }
  if (el.reasonSelect) el.reasonSelect.value = "";
  if (el.answerInput) {
    el.answerInput.value = "";
    el.answerInput.disabled = false;
    el.answerInput.focus();
  }
  if (el.submitBtn) el.submitBtn.hidden = false;
  if (el.nextBtn) el.nextBtn.hidden = true;
  if (el.feedbackText) el.feedbackText.textContent = "";
  if (el.prompt) setMathText(el.prompt, currentQuestion.prompt);
  if (el.questionText && currentQuestion.questionText) {
    setMathText(el.questionText, currentQuestion.questionText);
  }
  renderKeypad(currentQuestion);
}

async function renderReview() {
  const attempts = await repo.listAttempts(USER_ID);
  const { total, correct, rate, tagCounts } = summarizeAttempts(attempts);
  const tagText = Object.entries(tagCounts)
    .map(([k, v]) => `${k}:${v}`)
    .join(" / ");

  if (el.summary) {
    el.summary.textContent = `解答数: ${total} / 正解: ${correct} / 正答率: ${rate}%${
      tagText ? `（${tagText}）` : ""
    }`;
  }
  if (!el.historyList) return;

  const items = attempts.slice(0, 20).map((a) => {
    const formula = formulas.find((f) => f.id === a.formulaId);
    const palette = TAB_PALETTE[getPaletteIndex(a.formulaId)];

    const li = document.createElement("li");
    li.className = "review-item";

    const tabLine = document.createElement("div");
    tabLine.className = "review-tab";
    tabLine.textContent = formula ? formula.title : a.formulaId || activeFormulaId || "";
    tabLine.style.background = palette.tabBg;
    tabLine.style.color = palette.text;

    const exprLine = document.createElement("div");
    exprLine.className = "review-expr";
    exprLine.appendChild(formatMathFragment(a.questionPrompt || ""));

    const metaLine = document.createElement("div");
    metaLine.className = "review-meta";
    const ansSpan = document.createElement("span");
    ansSpan.textContent = `解答: ${a.userAnswer}`;
    const markSpan = document.createElement("span");
    markSpan.className = a.isCorrect ? "mark-ok" : "mark-ng";
    markSpan.textContent = a.isCorrect ? "○" : "×";
    metaLine.append(ansSpan, markSpan);

    li.append(tabLine, exprLine, metaLine);

    if (!a.isCorrect) {
      const reasonLine = document.createElement("div");
      reasonLine.className = "review-reason";
      const tagObj = MISTAKE_TAGS.find((t) => t.id === a.mistakeTag);
      const label =
        a.mistakeTag && a.mistakeTag !== "none"
          ? tagObj
            ? tagObj.label
            : a.mistakeTag
          : "";
      reasonLine.textContent = `理由: ${label}`;
      li.appendChild(reasonLine);
    }
    return li;
  });
  el.historyList.replaceChildren(...items);
}

async function handleSubmit(event) {
  event?.preventDefault();
  if (!currentQuestion || !el.answerInput) return;
  const formula = getFormulaById(activeFormulaId);
  const userAnswer = el.answerInput.value.trim();
  if (!userAnswer) return;

  const isCorrect = checkAnswer(userAnswer, currentQuestion.expectedAnswer, {
    allowUnit: currentQuestion.unit || "",
  });

  if (isCorrect) {
    const record = createAttemptRecord({
      userId: USER_ID,
      formulaId: formula.id,
      questionPrompt: currentQuestion.prompt,
      userAnswer,
      isCorrect: true,
      mistakeTag: "none",
    });
    await repo.saveAttempt(record);
    stageState = advanceStage(stageState, true);
    renderStage();
    if (el.feedbackArea) el.feedbackArea.hidden = false;
    if (el.feedbackText) setMathText(el.feedbackText, `正解！ ${currentQuestion.explanation}`);
    if (el.reasonRow) {
      el.reasonRow.hidden = true;
      el.reasonRow.style.display = "none";
    }
    pendingWrongRecord = null;
    latestAttemptId = record.id ?? null;
  } else {
    const record = createAttemptRecord({
      userId: USER_ID,
      formulaId: formula.id,
      questionPrompt: currentQuestion.prompt,
      userAnswer,
      isCorrect: false,
      mistakeTag: "none",
    });
    await repo.saveAttempt(record);
    pendingWrongRecord = record;
    latestAttemptId = record.id ?? null;

    if (el.feedbackArea) el.feedbackArea.hidden = false;
    if (el.feedbackText) {
      setMathText(
        el.feedbackText,
        `不正解（正答: ${currentQuestion.expectedAnswer}）。${currentQuestion.explanation}`
      );
    }
    const showReasonBox = Boolean(settings.showReason);
    if (el.reasonRow) {
      el.reasonRow.hidden = !showReasonBox;
      el.reasonRow.style.display = showReasonBox ? "flex" : "none";
    }
  }

  el.answerInput.disabled = true;
  if (el.submitBtn) el.submitBtn.hidden = true;
  if (el.nextBtn) {
    el.nextBtn.hidden = false;
    el.nextBtn.focus();
  }
  await renderReview();
}

async function saveReasonSelection() {
  const target = pendingWrongRecord || (latestAttemptId ? { id: latestAttemptId } : null);
  if (!target || !el.reasonSelect) return;
  const tag = el.reasonSelect.value || "none";
  if (typeof repo.updateAttemptMistakeTag === "function") {
    await repo.updateAttemptMistakeTag(USER_ID, target.id, tag);
  } else if (pendingWrongRecord) {
    const updated = createAttemptRecord({
      ...pendingWrongRecord,
      mistakeTag: tag,
    });
    await repo.saveAttempt(updated);
  }
  await renderReview();
}

function setDrawer(open) {
  if (el.drawer) el.drawer.hidden = !open;
  if (el.backdrop) el.backdrop.hidden = !open;
  el.menuToggleBtn?.setAttribute("aria-expanded", String(open));
}

function setModal(modalEl, open) {
  if (modalEl) modalEl.hidden = !open;
}

el.answerForm?.addEventListener("submit", handleSubmit);
el.submitBtn?.addEventListener("click", (e) => {
  if (!el.answerForm) handleSubmit(e);
});
el.nextBtn?.addEventListener("click", renderQuestion);

el.reasonSelect?.addEventListener("change", saveReasonSelection);
el.saveMistakeBtn?.addEventListener("click", async () => {
  await saveReasonSelection();
  if (el.feedbackText) {
    el.feedbackText.appendChild(document.createTextNode("（誤答理由を保存しました）"));
  }
});

el.menuToggleBtn?.addEventListener("click", () => setDrawer(true));
el.closeDrawerBtn?.addEventListener("click", () => setDrawer(false));
el.backdrop?.addEventListener("click", () => setDrawer(false));

el.toggleReason?.addEventListener("change", (e) => {
  settings.showReason = e.target.checked;
  syncSettingsUI();
});
el.toggleCollapse?.addEventListener("change", (e) => {
  settings.collapseFormula = e.target.checked;
  syncSettingsUI();
});
el.studyModeSelect?.addEventListener("change", (e) => {
  settings.mode = e.target.value;
  syncSettingsUI();
});

el.openShortcutsBtn?.addEventListener("click", () => {
  setDrawer(false);
  setModal(el.shortcutsModal, true);
});
el.closeShortcutsBtn?.addEventListener("click", () => setModal(el.shortcutsModal, false));

el.exportBtn?.addEventListener("click", async () => {
  const json = await repo.exportAttemptsJson(USER_ID);
  if (el.exportOutput) {
    el.exportOutput.hidden = false;
    el.exportOutput.textContent = json;
  }
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mathtest-attempts.json";
  a.click();
  URL.revokeObjectURL(url);
});

el.restartStageBtn?.addEventListener("click", () => {
  stageState = createInitialStageState();
  renderStage();
  renderQuestion();
});

el.openResetModalBtn?.addEventListener("click", () => {
  setDrawer(false);
  setModal(el.resetModal, true);
});
el.cancelResetBtn?.addEventListener("click", () => setModal(el.resetModal, false));
el.confirmResetBtn?.addEventListener("click", async () => {
  stageState = createInitialStageState();
  if (typeof repo.clearAttempts === "function") {
    await repo.clearAttempts(USER_ID);
  }
  setModal(el.resetModal, false);
  renderStage();
  await renderReview();
  renderQuestion();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    setDrawer(false);
    setModal(el.resetModal, false);
    setModal(el.shortcutsModal, false);
  } else if (
    e.key === "Enter" &&
    el.nextBtn &&
    !el.nextBtn.hidden &&
    document.activeElement !== el.reasonSelect
  ) {
    e.preventDefault();
    renderQuestion();
  }
});

async function main() {
  initMistakeSelect();
  formulas = await repo.listFormulas();
  if (!Array.isArray(formulas) || formulas.length === 0) {
    throw new Error("formulas が空です");
  }

  const savedTabs = loadJSON(STORAGE_KEYS.visibleTabs, null);
  visibleFormulaIds = Array.isArray(savedTabs)
    ? savedTabs.filter((id) => formulas.some((f) => f.id === id))
    : formulas.map((f) => f.id);
  if (visibleFormulaIds.length === 0) {
    visibleFormulaIds = formulas.map((f) => f.id);
  }
  activeFormulaId = visibleFormulaIds[0];

  syncSettingsUI();
  renderTabCustomize();
  renderTabs();
  renderFormula();
  renderStage();
  renderQuestion();
  await renderReview();
}

main().catch((err) => {
  console.error("MathTest init error:", err);
  if (el.prompt) {
    el.prompt.textContent = `初期化エラー: ${err.message}`;
  }
});
