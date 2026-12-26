export const TARGET_CORRECT_COUNT = 5;

export function createInitialStageState() {
  return {
    correctCount: 0,
    isCleared: false,
  };
}

export function advanceStage(state, isCorrect) {
  if (!isCorrect || state.isCleared) {
    return state;
  }
  const nextCount = Math.min(state.correctCount + 1, TARGET_CORRECT_COUNT);
  return {
    correctCount: nextCount,
    isCleared: nextCount >= TARGET_CORRECT_COUNT,
  };
}

export function getStageProgressText(state) {
  if (state.isCleared) {
    return `CLEAR!（${TARGET_CORRECT_COUNT} / ${TARGET_CORRECT_COUNT} 問正解で開花しました）`;
  }
  return `成長ステージ: ${state.correctCount} / ${TARGET_CORRECT_COUNT}`;
}
