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

const el = {
  appTitle: document.querySelector("#app-title"),
  menuToggleBtn: document.querySelector("#menu-toggle-btn"),
  drawer: document.querySelector("#settings-drawer"),
  backdrop: document.querySelector("#drawer-backdrop"),
  closeDrawerBtn: document.querySelector("#close-drawer-btn"),
  toggleReason: document.querySelector("#toggle-reason"),
  toggleCollapse: document.querySelector("#toggle-collapse"),
  studyModeSelect: document.querySelector("#study-mode-select"),
  tabCustomizeList: document.querySelector("#tab-customize-list"),
  folderTabs: document.querySelector("#folder-tabs"),
  topicCard: document.querySelector("#topic-card"),
  formulaBox: document.querySelector("#formula-box"),
  plantArea: document.querySelector("#plant-area"),
  stageStatus: document.querySelector("#stage-status"),
  clearBanner: document.querySelector("#clear-banner"),
  restartStageBtn: document.querySelector("#restart-stage-btn"),
  formulaTitle: document.querySelector("#formula-title"),
  formulaExpr: document.querySelector("#formula-expr"),
  formulaDesc: document.querySelector("#formula-desc"),
  prompt: document.querySelector("#question-prompt"),
  answerInput: document.querySelector("#answer-input"),
  submitBtn: document.querySelector("#submit-btn"),
  nextBtn: document.querySelector("#next-btn"),
  mistakeRow: document.querySelector("#mistake-row"),
  mistakeSelect: document.querySelector("#mistake-select"),
  saveMistakeBtn: document.querySelector("#save-mistake-btn"),
  feedback: document.querySelector("#feedback"),
  summary: document.querySelector("#summary"),
  historyList: document.querySelector("#history-list"),
  exportBtn: document.querySelector("#export-btn"),
  exportOutput: document.querySelector("#export-output"),
  resetModal: document.querySelector("#reset-modal"),
  openResetModalBtn: document.querySelector("#open-reset-modal-btn"),
  cancelResetBtn: document.querySelector("#cancel-reset-btn"),
  confirmResetBtn: document.querySelector("#confirm-reset-btn"),
};

const plantGauge = el.plantArea ? createPlantGauge(el.plantArea) : null;

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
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
let stageState = createInitialStageState();

function initMistakeSelect() {
  if (!el.mistakeSelect) return;
  el.mistakeSelect.innerHTML =
    `<option value="">（未選択）</option>` +
    MISTAKE_TAGS.filter((t) => t.id !== "none")
      .map((t) => `<option value="${t.id}">${t.label}</option>`)
      .join("");
}

function getCurrentFormula() {
  return formulas.find((f) => f.id === activeFormulaId) || formulas[0] || null;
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
      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.textContent = f.title;
      btn.setAttribute("aria-selected", String(f.id === activeFormulaId));
      btn.addEventListener("click", () => {
        activeFormulaId = f.id;
        renderTabs();
        renderFormula();
        renderQuestion();
      });
      return btn;
    })
  );
  if (el.topicCard) {
    el.topicCard.dataset.topic = activeFormulaId;
  }
}

function renderTabCustomize() {
  if (!el.tabCustomizeList) return;
  el.tabCustomizeList.replaceChildren(
    ...formulas.map((f) => {
      const label = document.createElement("label");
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
      label.append(cb, document.createTextNode(` ${f.title}`));
      return label;
    })
  );
}

function syncSettingsUI() {
  if (el.appTitle) el.appTitle.textContent = APP_NAME;
  document.title = APP_NAME;
  if (el.toggleReason) el.toggleReason.checked = settings.showReason;
  if (el.toggleCollapse) el.toggleCollapse.checked = settings.collapseFormula;
  if (el.studyModeSelect) el.studyModeSelect.value = settings.mode;
  if (el.formulaBox) el.formulaBox.classList.toggle("collapsed", settings.collapseFormula);
  saveJSON(STORAGE_KEYS.settings, settings);
}

function renderFormula() {
  const formula = getCurrentFormula();
  if (!formula) return;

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
  const isCleared = Boolean(stageState.isCleared && stageState.correctCount >= 5);
  plantGauge?.setStage(stageState.correctCount);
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
  const formula = getCurrentFormula();
  if (!formula) return;

  currentQuestion = generateQuadraticQuestion(formula.id);
  pendingWrongRecord = null;
  if (el.mistakeRow) el.mistakeRow.style.display = "none";
  if (el.answerInput) {
    el.answerInput.value = "";
    el.answerInput.disabled = false;
    el.answerInput.focus();
  }
  if (el.feedback) el.feedback.textContent = "";
  if (el.prompt) setMathText(el.prompt, currentQuestion.prompt);
}

async function renderReview() {
  const attempts = await repo.listAttempts(USER_ID);
  const { total, correct, rate, tagCounts } = summarizeAttempts(attempts);
  const tagText = Object.entries(tagCounts)
    .map(([k, v]) => `${k}:${v}`)
    .join(" / ");

  if (el.summary) {
    el.summary.textContent = `解答数: ${total} / 正解: ${correct} / 正答率: ${rate}%${tagText ? `（${tagText}）` : ""}`;
  }
  if (!el.historyList) return;

  const items = attempts.slice(0, 20).map((a) => {
    const li = document.createElement("li");
    li.className = "review-item";

    const tabLine = document.createElement("div");
    tabLine.className = "review-tab";
    tabLine.textContent = a.formulaId || activeFormulaId || "";

    const exprLine = document.createElement("div");
    exprLine.className = "review-expr";
    exprLine.appendChild(formatMathFragment(a.questionPrompt || ""));

    const metaLine = document.createElement("div");
    metaLine.className = "review-meta";
    metaLine.textContent = `解答: ${a.userAnswer}   ${a.isCorrect ? "○" : "×"}`;

    li.append(tabLine, exprLine, metaLine);

    // 正解は3段、不正解のみ4段目（理由が空でも枠を維持）
    if (!a.isCorrect) {
      const reasonLine = document.createElement("div");
      reasonLine.className = "review-reason";
      const label = a.mistakeTag && a.mistakeTag !== "none" ? a.mistakeTag : "";
      reasonLine.textContent = `理由: ${label}`;
      li.appendChild(reasonLine);
    }
    return li;
  });
  el.historyList.replaceChildren(...items);
}

async function handleSubmit() {
  if (!currentQuestion || !el.answerInput) return;
  const formula = getCurrentFormula();
  const userAnswer = el.answerInput.value;
  const isCorrect = checkAnswer(userAnswer, currentQuestion.expectedAnswer);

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
    if (el.feedback) setMathText(el.feedback, `正解！ ${currentQuestion.explanation}`);
    if (el.mistakeRow) el.mistakeRow.style.display = "none";
    await renderReview();
    return;
  }

  pendingWrongRecord = {
    userId: USER_ID,
    formulaId: formula.id,
    questionPrompt: currentQuestion.prompt,
    userAnswer,
    isCorrect: false,
  };
  if (el.feedback) {
    setMathText(
      el.feedback,
      `不正解（正答: ${currentQuestion.expectedAnswer}）。${currentQuestion.explanation}`
    );
  }
  if (el.mistakeRow) {
    el.mistakeRow.style.display = settings.showReason ? "flex" : "none";
  }
}

el.submitBtn?.addEventListener("click", handleSubmit);

el.saveMistakeBtn?.addEventListener("click", async () => {
  if (!pendingWrongRecord) return;
  const chosen = el.mistakeSelect?.value || "";
  const record = createAttemptRecord({
    ...pendingWrongRecord,
    mistakeTag: chosen || "none",
  });
  await repo.saveAttempt(record);
  pendingWrongRecord = null;
  if (el.mistakeRow) el.mistakeRow.style.display = "none";
  el.feedback?.appendChild(document.createTextNode("（誤答理由を保存しました）"));
  await renderReview();
});

el.nextBtn?.addEventListener("click", renderQuestion);

function resetStageAndHistory() {
  stageState = createInitialStageState();
  if (typeof repo.clearAttempts === "function") {
    repo.clearAttempts(USER_ID);
  }
  renderStage();
  renderReview();
  renderQuestion();
}

el.restartStageBtn?.addEventListener("click", () => {
  stageState = createInitialStageState();
  renderStage();
  renderQuestion();
});

el.openResetModalBtn?.addEventListener("click", () => {
  if (el.resetModal) el.resetModal.hidden = false;
});
el.cancelResetBtn?.addEventListener("click", () => {
  if (el.resetModal) el.resetModal.hidden = true;
});
el.confirmResetBtn?.addEventListener("click", () => {
  resetStageAndHistory();
  if (el.resetModal) el.resetModal.hidden = true;
});

function setDrawer(open) {
  if (el.drawer) el.drawer.hidden = !open;
  if (el.backdrop) el.backdrop.hidden = !open;
}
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

el.exportBtn?.addEventListener("click", async () => {
  const json = await repo.exportAttemptsJson(USER_ID);
  if (el.exportOutput) {
    el.exportOutput.hidden = false;
    el.exportOutput.textContent = json;
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    setDrawer(false);
    if (el.resetModal) el.resetModal.hidden = true;
  }
});

async function main() {
  initMistakeSelect();
  formulas = await repo.listFormulas();
  const savedTabs = loadJSON(STORAGE_KEYS.visibleTabs, null);
  visibleFormulaIds = Array.isArray(savedTabs) && savedTabs.length
    ? savedTabs.filter((id) => formulas.some((f) => f.id === id))
    : formulas.map((f) => f.id);
  if (!visibleFormulaIds.length) visibleFormulaIds = formulas.map((f) => f.id);
  activeFormulaId = visibleFormulaIds[0];

  syncSettingsUI();
  renderTabCustomize();
  renderTabs();
  renderFormula();
  renderStage();
  renderQuestion();
  await renderReview();
}

main();
