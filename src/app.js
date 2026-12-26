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

const USER_ID = "guest-local";
const repo = new LocalProblemRepository();

const el = {
  plantArea: document.querySelector("#plant-area"),
  stageStatus: document.querySelector("#stage-status"),
  clearBanner: document.querySelector("#clear-banner"),
  restartStageBtn: document.querySelector("#restart-stage-btn"),
  formulaBox: document.querySelector("#formula-box"),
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
};

const plantGauge = createPlantGauge(el.plantArea);

let currentFormula = null;
let currentQuestion = null;
let pendingWrongRecord = null;
let stageState = createInitialStageState();

function initMistakeSelect() {
  el.mistakeSelect.innerHTML = MISTAKE_TAGS.filter((t) => t.id !== "none")
    .map((t) => `<option value="${t.id}">${t.label}</option>`)
    .join("");
}

function renderFormula(formula) {
  const title = document.createElement("strong");
  title.textContent = formula.title;

  const code = document.createElement("code");
  setMathText(code, formula.expression);

  const summary = document.createElement("p");
  setMathText(summary, formula.summary);

  el.formulaBox.replaceChildren(title, code, summary);
}

function renderStage() {
  const isCleared = Boolean(stageState.isCleared && stageState.correctCount >= 5);
  plantGauge.setStage(stageState.correctCount);
  el.stageStatus.textContent = isCleared
    ? "CLEAR!（5 / 5 問正解で開花しました）"
    : getStageProgressText(stageState);
  el.clearBanner.hidden = !isCleared;
}

function renderQuestion() {
  currentQuestion = generateQuadraticQuestion(currentFormula.id);
  pendingWrongRecord = null;
  el.mistakeRow.style.display = "none";
  el.answerInput.value = "";
  el.feedback.textContent = "";
  setMathText(el.prompt, currentQuestion.prompt);
}

async function renderReview() {
  const attempts = await repo.listAttempts(USER_ID);
  const { total, correct, rate, tagCounts } = summarizeAttempts(attempts);
  const tagText = Object.entries(tagCounts)
    .map(([k, v]) => `${k}:${v}`)
    .join(" / ");

  el.summary.textContent = `解答数: ${total} / 正解: ${correct} / 正答率: ${rate}%${tagText ? `（${tagText}）` : ""}`;

  const items = attempts.slice(0, 10).map((a) => {
    const li = document.createElement("li");
    li.appendChild(
      formatMathFragment(
        `${a.isCorrect ? "○" : "×"} 解答: ${a.userAnswer}（タグ: ${a.mistakeTag}）`
      )
    );
    return li;
  });
  el.historyList.replaceChildren(...items);
}

el.submitBtn.addEventListener("click", async () => {
  const userAnswer = el.answerInput.value;
  const isCorrect = checkAnswer(userAnswer, currentQuestion.expectedAnswer);

  if (isCorrect) {
    const record = createAttemptRecord({
      userId: USER_ID,
      formulaId: currentFormula.id,
      questionPrompt: currentQuestion.prompt,
      userAnswer,
      isCorrect: true,
      mistakeTag: "none",
    });
    await repo.saveAttempt(record);
    stageState = advanceStage(stageState, true);
    renderStage();
    setMathText(el.feedback, `正解！ ${currentQuestion.explanation}`);
    el.mistakeRow.style.display = "none";
    await renderReview();
    return;
  }

  pendingWrongRecord = {
    userId: USER_ID,
    formulaId: currentFormula.id,
    questionPrompt: currentQuestion.prompt,
    userAnswer,
    isCorrect: false,
  };
  setMathText(
    el.feedback,
    `不正解（正答: ${currentQuestion.expectedAnswer}）。${currentQuestion.explanation}`
  );
  el.mistakeRow.style.display = "flex";
});

el.saveMistakeBtn.addEventListener("click", async () => {
  if (!pendingWrongRecord) return;
  const record = createAttemptRecord({
    ...pendingWrongRecord,
    mistakeTag: el.mistakeSelect.value,
  });
  await repo.saveAttempt(record);
  pendingWrongRecord = null;
  el.mistakeRow.style.display = "none";
  el.feedback.appendChild(document.createTextNode("（誤答理由を保存しました）"));
  await renderReview();
});

el.nextBtn.addEventListener("click", renderQuestion);

el.restartStageBtn.addEventListener("click", () => {
  stageState = createInitialStageState();
  renderStage();
  renderQuestion();
});

el.exportBtn.addEventListener("click", async () => {
  const json = await repo.exportAttemptsJson(USER_ID);
  el.exportOutput.hidden = false;
  el.exportOutput.textContent = json;
});

async function main() {
  initMistakeSelect();
  const formulas = await repo.listFormulas();
  currentFormula = formulas[0];
  renderFormula(currentFormula);
  renderStage();
  renderQuestion();
  await renderReview();
}

main();
