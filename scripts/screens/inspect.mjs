/**
 * ひらいている画面を、ページの中で調べる。ブラウザへそのまま送られるので、外の物は使えない。
 * 見るのは、使う人が困ること: ページが横にはみ出す・字が切れる・短い言葉や番号が割れる・字やボタンが重なる・箱からはみ出す・ボタンがほかの物の下にあって押せない。
 * 「…」で略す作り（text-overflow: ellipsis・行数の上限）は、わざとなので数えない。
 *
 * @param {{ minText?: number, minPress?: number }} [rules] 字の大きさと、押せる範囲の、いちばん小さくてよい値（px）。決まりのある画面だけ
 * @returns {string[]} 見つけた物。無ければ空
 */
export function inspect({ minText = 0, minPress = 0 } = {}) {
  const SLACK = 1.5;
  const PRESS = "a[href],button,summary,select,input:not([type=hidden]),textarea,[role=button],[role=tab],[role=radio],[role=checkbox],[role=switch]";
  const found = new Set();
  const root = document.scrollingElement ?? document.documentElement;
  const nameOf = (el) => `「${(el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || el.getAttribute("placeholder") || el.getAttribute("name") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 24)}」`;
  const isShown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });

  /** 読み上げのためだけに置いた、見えない字か（1px に縮める・切り抜く） */
  const isForReaders = (el) => {
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      const { width, height } = at.getBoundingClientRect();
      const { overflow, clipPath, clip } = getComputedStyle(at);
      if ((width <= 1 || height <= 1) && overflow !== "visible") return true;
      if (clipPath === "inset(50%)" || clip === "rect(0px, 0px, 0px, 0px)") return true;
    }
    return false;
  };
  const isLive = (el) => isShown(el) && !el.closest("[aria-hidden=true],[inert]") && !isForReaders(el);

  /** 字は、枠ではなく、字そのものの場所で測る */
  const inkOf = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  };
  /** 「編/集」のように、ひとことや、電話番号・日付・金額が途中で割れて、何行になっているか。割れていなければ 1 */
  const brokenLines = (el) => {
    const text = el.innerText?.trim() ?? "";
    if (el.children.length > 0 || !/^([\p{L}\p{N}ー]{2,5}|[\d/:,.¥￥+-]{2,16})$/u.test(text) || getComputedStyle(el).writingMode !== "horizontal-tb") return 1;
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set(Array.from(range.getClientRects(), ({ top }) => Math.round(top))).size;
  };
  /** 「…」で略す作りの中か */
  const isShortened = (el) => {
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      const { textOverflow, webkitLineClamp, overflowX } = getComputedStyle(at);
      if ((textOverflow === "ellipsis" && overflowX !== "visible") || !["none", ""].includes(webkitLineClamp)) return true;
    }
    return false;
  };

  /** その軸で、端に着くまでに切られる長さ。送って見られる所にあれば、切られていない */
  const cutBy = (el, box, axis) => {
    const across = axis === "x";
    let [from, to] = across ? [box.left, box.right] : [box.top, box.bottom];
    let worst = 0;
    for (let at = el.parentElement; at && at !== document.body && at !== root; at = at.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(at);
      const way = across ? overflowX : overflowY;
      if (way === "visible") continue;
      const edge = at.getBoundingClientRect();
      const [low, high] = across ? [edge.left, edge.right] : [edge.top, edge.bottom];
      if (way === "auto" || way === "scroll") [from, to] = [Math.max(from, low), Math.min(to, high)];
      if (from >= to) return 0; // 送った先か、わざと隠した所（折りたたみ・横に送る絵）にある
      worst = Math.max(worst, low - from, to - high);
    }
    if (across) worst = Math.max(worst, -from, to - innerWidth);
    return worst;
  };

  /** 色のついた箱（カード・帯）から、横にはみ出している長さ。わざと角に乗せた物（absolute など）は数えない */
  const outOfCard = (el) => {
    const { left, right } = el.getBoundingClientRect();
    for (let at = el; at && at !== document.body && at !== root; at = at.parentElement) {
      const { position, overflowX, display, backgroundColor, transform } = getComputedStyle(at);
      if (at !== el && display !== "inline" && !/^(transparent|rgba\(.*, 0\))$/.test(backgroundColor)) {
        const edge = at.getBoundingClientRect();
        const out = Math.max(edge.left - left, right - edge.right);
        if (out > SLACK * 2 && overflowX === "visible") return out;
      }
      if (["absolute", "fixed"].includes(position) || transform !== "none" || (at !== el && overflowX !== "visible")) return 0;
    }
    return 0;
  };

  /** ひらいた一覧（プルダウン・検索の候補）か。影をつけて、下の中身の上に浮かべてある */
  const isFloating = (at) => {
    if (at.matches("[role=listbox],[role=menu],[popover]")) return true;
    const { position, zIndex, boxShadow } = getComputedStyle(at);
    return position === "absolute" && Number(zIndex) > 0 && boxShadow !== "none" && at.querySelector(PRESS) !== null;
  };
  /** 画面に貼りついた物（ヘッダーなど）か、ひらいた一覧の中か。下の中身との重なりは、わざと */
  const pinOf = (el) => {
    for (let at = el; at && at !== document.body; at = at.parentElement) if (isFloating(at) || ["fixed", "sticky"].includes(getComputedStyle(at).position)) return at;
    return null;
  };
  /** いま見えている分。送る枠の外に隠れた分は、重なりに数えない */
  const seenOf = (el, box) => {
    let { left, right, top, bottom } = box ?? el.getBoundingClientRect();
    // 字は、自分の枠でも切られる（「…」で略したとき）
    for (let at = box ? el : el.parentElement; at && at !== document.body; at = at.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(at);
      const edge = at.getBoundingClientRect();
      if (overflowX !== "visible") [left, right] = [Math.max(left, edge.left), Math.min(right, edge.right)];
      if (overflowY !== "visible") [top, bottom] = [Math.max(top, edge.top), Math.min(bottom, edge.bottom)];
    }
    return { left, right, top, bottom, area: Math.max(0, right - left) * Math.max(0, bottom - top) };
  };
  const meet = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];

  const dialogs = Array.from(document.querySelectorAll("dialog[open],[role=dialog],[role=alertdialog]")).filter(isShown);
  /** ページの上に、画面いっぱいの 1 枚（アプリのような画面）が出ていれば、それ。後ろに隠れたページは、見えないし、押せなくてよい */
  const cover = document.elementsFromPoint(innerWidth / 2, innerHeight / 2).map(pinOf).find((el) => {
    if (!el || !el.querySelector(PRESS)) return false;
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return left <= 0 && top <= 0 && right >= document.documentElement.clientWidth && bottom >= innerHeight;
  });
  const scope = dialogs.at(-1) ?? cover ?? document.body;
  const buttons = Array.from(scope.querySelectorAll(PRESS)).filter((el) => isLive(el) && el.getClientRects().length > 0);
  const words = Array.from(scope.querySelectorAll("*")).filter((el) => !(el instanceof SVGElement) && !el.closest("script,style,noscript,title,option,iframe") && Array.from(el.childNodes).some((node) => node.nodeType === 3 && node.textContent.trim()) && isLive(el));

  if (root.scrollWidth > innerWidth + SLACK && getComputedStyle(root).overflowX !== "hidden") found.add(`ページが横に ${root.scrollWidth - innerWidth}px はみ出す`);
  if (words.length === 0) found.add("字が 1 つも出ていない");

  for (const el of words) {
    const letters = parseFloat(getComputedStyle(el).fontSize);
    if (letters < minText) found.add(`${nameOf(el)} の字が ${letters}px（${minText}px より小さい）`);
    if (brokenLines(el) > 1) found.add(`${nameOf(el)} が、言葉の途中で ${brokenLines(el)} 行に割れる`);
    if (isShortened(el)) continue;
    const ink = inkOf(el);
    // せまい所に押しこまれて、1〜2 字ずつ縦に並んでいる
    if (el.children.length === 0 && el.innerText.trim().length >= 6 && getComputedStyle(el).writingMode === "horizontal-tb" && ink.width < letters * 2.5 && ink.height > letters * 4) found.add(`${nameOf(el)} が、1〜2 字ずつ縦に並ぶ`);
    const size = parseFloat(getComputedStyle(el).fontSize);
    for (const [axis, way] of [["x", "横"], ["y", "縦"]]) {
      const cut = cutBy(el, ink, axis);
      // 字の上下には、もともと少し空きがある。そこだけが切れても、字は欠けない
      if (cut > (axis === "y" ? Math.max(SLACK, size * 0.2) : SLACK)) found.add(`${nameOf(el)} の字が、${way}に ${Math.round(cut)}px 切れる`);
    }
    const { overflowX, display } = getComputedStyle(el);
    if (display !== "inline" && ["hidden", "clip"].includes(overflowX) && el.scrollWidth > el.clientWidth + SLACK) found.add(`${nameOf(el)} の字が、横に ${el.scrollWidth - el.clientWidth}px 切れる`);
  }
  for (const el of buttons) {
    // 字だけの入り口は、行の高さぶん。印を付ける四角などは、名前（label）ごと押せる
    const area = (el.matches("input[type=checkbox],input[type=radio]") ? (el.closest("label") ?? el) : el).getBoundingClientRect();
    // ボタンの言葉は、印（アイコン）や数字と並んでいても、途中で割らない
    if (el.matches("button,[role=button],[role=tab]") && getComputedStyle(el).writingMode === "horizontal-tb") {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const word = node.textContent.trim();
        if (!/^[\p{L}\p{N}ー]{2,8}$/u.test(word) || !isLive(node.parentElement)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const lines = new Set(Array.from(range.getClientRects()).filter(({ width }) => width > 0).map(({ top }) => Math.round(top))).size;
        if (lines > 1) found.add(`ボタンの「${word}」 が、言葉の途中で ${lines} 行に割れる`);
      }
    }
    if (minPress > 0 && Math.min(area.width, area.height) < minPress - 0.5) found.add(`${nameOf(el)} の押せる範囲が ${Math.round(area.width)}×${Math.round(area.height)}px（${minPress}px より小さい）`);
    if (el.matches("a") && getComputedStyle(el).display === "inline") continue;
    const cut = cutBy(el, el.getBoundingClientRect(), "x");
    if (cut > SLACK * 2) found.add(`${nameOf(el)} が、横に ${Math.round(cut)}px 切れる`);
    const out = outOfCard(el);
    if (out > 0) found.add(`${nameOf(el)} が、のっている箱から横に ${Math.round(out)}px はみ出す`);
  }

  const inks = words.map((el) => ({ el, pin: pinOf(el), box: seenOf(el, inkOf(el)) })).filter(({ box }) => box.area > 0);
  for (const [i, a] of inks.entries()) {
    for (const b of inks.slice(i + 1)) {
      if (a.pin !== b.pin || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const [across, down] = meet(a.box, b.box);
      if (across <= SLACK || down <= 0) continue;
      // 行のまとまりどうしは、枠では重なって見えることがある。字の行ごとに、もう一度たしかめる
      const size = Math.min(parseFloat(getComputedStyle(a.el).fontSize), parseFloat(getComputedStyle(b.el).fontSize));
      const linesOf = ({ el }) => Array.from(el.childNodes).filter((node) => node.nodeType === 3 && node.textContent.trim()).flatMap((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return Array.from(range.getClientRects()).map((rect) => seenOf(el, rect)).filter(({ area }) => area > 0);
      });
      const [one, two] = [linesOf(a), linesOf(b)];
      const clash = one.flatMap((x) => two.map((y) => meet(x, y))).find(([x, y]) => x > SLACK * 2 && y > size * 0.45);
      if (clash) found.add(`${nameOf(a.el)} の字と ${nameOf(b.el)} の字が、${Math.round(clash[0])}×${Math.round(clash[1])}px 重なる`);
    }
  }

  const boxes = buttons.map((el) => ({ el, pin: pinOf(el), box: seenOf(el) })).filter(({ box }) => box.area > 0);
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      if (a.pin !== b.pin || a.el.contains(b.el) || b.el.contains(a.el) || a.el.closest("label")?.contains(b.el)) continue;
      const [across, down] = meet(a.box, b.box);
      if (Math.min(across, down) <= SLACK * 2) continue;
      // 大きなカードの上に、小さなボタンがまるごと乗っているのは、わざと。押せることは、下で見る
      const [small, large] = [Math.min(a.box.area, b.box.area), Math.max(a.box.area, b.box.area)];
      const field = a.box.area > b.box.area ? a.el : b.el; // 入力欄の中のボタン（一覧を開く・消す）も、わざと
      if (across * down >= small * 0.95 && (large >= small * 3 || field.matches("input,select,textarea"))) continue;
      if (across * down < small * 0.1) continue; // 角がふれるだけ
      if (getComputedStyle(a.el).display === "inline" && getComputedStyle(b.el).display === "inline") continue;
      found.add(`${nameOf(a.el)} と ${nameOf(b.el)} が、${Math.round(across)}×${Math.round(down)}px 重なる`);
    }
  }

  // 送れる物は送って、そこを押したときに、本当に届くか。上に貼りついた帯のうしろに入るだけなら、送り直せば押せる
  const [atX, atY] = [scrollX, scrollY];
  /** 上にかぶっている物。無ければ null */
  const coverOf = (el) => {
    const rect = Array.from(el.getClientRects()).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!rect) return null;
    const box = seenOf(el, rect);
    const [x, y] = [(Math.max(box.left, 0) + Math.min(box.right, innerWidth)) / 2, (Math.max(box.top, 0) + Math.min(box.bottom, innerHeight)) / 2];
    if (box.area <= 0 || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
    const hit = document.elementFromPoint(x, y);
    const reached = !hit || el.contains(hit) || hit.contains(el) || hit.closest("label")?.contains(el) || (pinOf(hit) && isFloating(pinOf(hit)) && !pinOf(hit).contains(el));
    return reached ? null : hit;
  };
  for (const { el } of boxes) {
    if (el.disabled || getComputedStyle(el).pointerEvents === "none" || el.matches("input[type=file],input[type=checkbox],input[type=radio]")) continue;
    // 上に貼りついた帯（sticky）の中は、送らなくても見えている
    const pin = pinOf(el);
    const ways = pin && getComputedStyle(pin).position === "sticky" ? [null] : ["center", "end", "start"];
    let hit = null;
    let away = false;
    for (const block of ways) {
      if (block) el.scrollIntoView({ block, inline: "nearest", behavior: "instant" });
      const { top, bottom } = el.getBoundingClientRect();
      away = (top + bottom) / 2 < 0 || (top + bottom) / 2 > innerHeight;
      hit = coverOf(el);
      if (!hit && !away) break;
    }
    if (away && pin) found.add(`${nameOf(el)} が、画面の外にあって押せない`);
    if (hit) found.add(`${nameOf(el)} の上に、${nameOf(hit)} がかぶって押せない`);
  }
  scrollTo({ left: atX, top: atY, behavior: "instant" });
  return [...found];
}

/**
 * 動きが止まったかを見くらべるための、いまの並び。新しい絵が 2 枚描かれるのを待ってから読む。
 * 混んだパソコンで絵が止まっているあいだを、「止まった」と読みちがえないため。動いている途中なら空
 *
 * @returns {Promise<string>}
 */
export async function shapeOf() {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (document.readyState !== "complete" || document.fonts.status !== "loaded") return "";
  // くりかえす動きは、待っても終わらない
  if (document.getAnimations().some(({ playState, effect }) => playState === "running" && effect?.getComputedTiming().iterations !== Infinity)) return "";
  return Array.from(document.querySelectorAll("a[href],button,input,h1,h2,h3,p,img")).map((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y, width, height].map(Math.round).join();
  }).join("|") || "字だけ";
}
