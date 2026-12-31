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

  const MINUS_CHARS = /[−ー－―‐‑‒–—]/g;

export function normalizeMathAnswer(raw, { allowUnit = "" } = {}) {
  let s = String(raw ?? "")
    .normalize("NFKC")
    .replace(MINUS_CHARS, "-")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/\s+/g, "")
    .toLowerCase();

  // 先頭の "x=" "y=" "d=" などを外す
  s = s.replace(/^(x|y|d|p|s)=/, "");

  // 単位を扱う単元なら、末尾の単位を分離して検証しやすくする
  let unit = "";
  if (allowUnit) {
    const u = allowUnit.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
    if (s.endsWith(u)) {
      unit = u;
      s = s.slice(0, -u.length);
    }
  }

  return { value: s, unit };
}

function parseFractionOrNumber(str) {
  if (/^[+-]?\d+$/.test(str)) {
    return Number(str);
  }
  const match = str.match(/^([+-]?\d+)\/([+-]?\d+)$/);
  if (!match) return null;
  const num = Number(match[1]);
  const den = Number(match[2]);
  if (den === 0) return null;
  return num / den;
}

export function checkAnswer(userAnswer, expectedAnswer, options = {}) {
  const user = normalizeMathAnswer(userAnswer, options);
  const expected = normalizeMathAnswer(expectedAnswer, options);

  if (!user.value || !expected.value) return false;
  if (options.allowUnit && user.unit !== expected.unit) return false;

  if (user.value === expected.value) return true;

  const uNum = parseFractionOrNumber(user.value);
  const eNum = parseFractionOrNumber(expected.value);
  if (uNum !== null && eNum !== null) {
    return Math.abs(uNum - eNum) < 1e-9;
  }
    return false;
  }
}
