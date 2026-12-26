function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randNonZeroInt(min, max) {
  let value = 0;
  while (value === 0) {
    value = randInt(min, max);
  }
  return value;
}

export function generateQuadraticQuestion(formulaId = "quad_formula") {
  // 二次方程式の条件 a ≠ 0 を保証
  const a = randNonZeroInt(1, 3);
  const b = randInt(-6, 6);
  const c = randInt(-4, 4);
  const discriminant = b * b - 4 * a * c;

  return {
    formulaId,
    prompt: `${a}x^2 ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`}x ${c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`} = 0 の判別式 D = b^2 - 4ac の値を求めよ。`,
    expectedAnswer: String(discriminant),
    explanation: `a=${a}, b=${b}, c=${c} より D = (${b})^2 - 4×${a}×(${c}) = ${discriminant}。`,
  };
}

export function checkAnswer(userAnswer, expectedAnswer) {
  const normalizedUser = userAnswer.trim().replace(/\s+/g, "");
  const normalizedExpected = expectedAnswer.trim().replace(/\s+/g, "");
  return normalizedUser !== "" && normalizedUser === normalizedExpected;
}

export function summarizeAttempts(attempts) {
  const total = attempts.length;
  const correct = attempts.filter((a) => a.isCorrect).length;
  const rate = total === 0 ? 0 : Math.round((correct / total) * 100);

  const tagCounts = attempts.reduce((acc, item) => {
    acc[item.mistakeTag] = (acc[item.mistakeTag] ?? 0) + 1;
    return acc;
  }, {});

  return { total, correct, rate, tagCounts };
}
