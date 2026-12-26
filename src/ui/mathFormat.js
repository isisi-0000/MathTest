/**
 * 多項式の係数を整形する。
 * - 0 の項（例: `0x^2`, `+ 0x`, `- 0x`, `+ 0`）は削除
 * - 1 / -1 の係数（例: `1x^2`, `-1x`, `+ 1x`, `- 1x`）は `1` を省略
 */
export function normalizePolynomialTerms(text = "") {
  let str = String(text);

  // 1. 0 の項を除去（例: `2x^2 + 0x - 2 = 0` -> `2x^2  - 2 = 0`）
  str = str.replace(
    /(?:([+-])\s*)?0(?:\s*\*\s*|\s*)(?:x(?:\^(\([^)]+\)|[+-]?[0-9a-zA-Z]+))?)/g,
    (match, sign, _exp, offset, full) => {
      // `= 0` の右辺単体のようなケースは壊さないため、直後に `=` や `x` が続かない `0` は触らない
      const hasVar = /x/.test(match);
      if (!hasVar) return match;
      const before = full.slice(0, offset).trim();
      const isAtStart = before === "" || before.endsWith("=") || before.endsWith("(");
      return isAtStart ? "" : "";
    }
  );

  // 2. `x` / `x^...` の前の `1` / `-1` を省略
  str = str.replace(
    /(^|[\s(])([+-])?\s*1(?:\s*\*\s*|\s*)(x(?:\^(\([^)]+\)|[+-]?[0-9a-zA-Z]+))?)/g,
    (_match, prefix, sign, varPart) => {
      return `${prefix}${sign ?? ""}${varPart}`;
    }
  );

  // 3. 連続する空白・先頭や `=` 直後の余分な `+` を整形
  str = str
    .replace(/\s{2,}/g, " ")
    .replace(/([=(]\s*)\+\s*/g, "$1")
    .replace(/^\s*\+\s*/, "")
    .trim();

  return str;
}

/**
 * 文字列内の「^指数」（例: x^2, b^2, (a+b)^2, x^-1）を
 * 安全な DocumentFragment（テキスト + <sup>）に変換する。
 */
export function formatMathFragment(text = "") {
  const fragment = document.createDocumentFragment();
  const str = normalizePolynomialTerms(text);
  // ^ の直後の符号付き数字・英字・括弧内を指数として抽出
  const pattern = /\^(\([^)]+\)|[+-]?[0-9a-zA-Z]+)/g;

  let lastIndex = 0;
  for (const match of str.matchAll(pattern)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      fragment.appendChild(document.createTextNode(str.slice(lastIndex, matchIndex)));
    }

    const rawExp = match[1];
    const expText =
      rawExp.startsWith("(") && rawExp.endsWith(")")
        ? rawExp.slice(1, -1)
        : rawExp;

    const sup = document.createElement("sup");
    sup.textContent = expText;
    fragment.appendChild(sup);

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < str.length) {
    fragment.appendChild(document.createTextNode(str.slice(lastIndex)));
  }

  return fragment;
}

export function setMathText(element, text = "") {
  element.replaceChildren(formatMathFragment(text));
}
