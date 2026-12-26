export const MISTAKE_TAGS = [
  { id: "none", label: "正解 / なし" },
  { id: "formula_recall", label: "公式忘れ" },
  { id: "sign_error", label: "符号ミス" },
  { id: "calc_slip", label: "計算ミス" },
  { id: "condition_miss", label: "条件見落とし" },
];

export function createAttemptRecord({
  userId = "guest-local",
  formulaId,
  questionPrompt,
  userAnswer,
  isCorrect,
  mistakeTag,
}) {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `att_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    userId,
    formulaId,
    questionPrompt,
    userAnswer,
    isCorrect,
    mistakeTag: isCorrect ? "none" : mistakeTag,
    answeredAt: new Date().toISOString(),
  };
}
