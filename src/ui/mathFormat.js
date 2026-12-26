/**
 * 文字列内の「^指数」（例: x^2, b^2, (a+b)^2, x^-1）を
 * 安全な DocumentFragment（テキスト + <sup>）に変換する。
 */
export function formatMathFragment(text = "") {
  const fragment = document.createDocumentFragment();
  const str = String(text);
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
