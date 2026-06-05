/*
 * X / Twitter Share Menu Reorder
 * --------------------------------
 * Puts "Copy link" above "Send via Chat" in the share popup.
 *
 * X is a React app whose menu rows live in a flexbox column. Physically
 * swapping the DOM nodes doesn't stick — React's reconciler restores its own
 * order on the next render. So instead of moving nodes, we set the CSS
 * `order` property on the two rows. React doesn't manage those inline styles,
 * so the reorder is stable, and flexbox does the visual swap for us.
 *
 * Items are located by their visible TEXT, so this keeps working even if X
 * changes its class names / roles.
 */
(() => {
  "use strict";

  // Flip to false to silence the console messages once it's working.
  const DEBUG = true;
  const log = (...a) => { if (DEBUG) console.debug("[share-menu-reorder]", ...a); };

  const COPY_RE = /^copy link$/i;   // "Copy link"
  const CHAT_RE = /^send via\b/i;   // "Send via Chat" / "Send via Direct Message"

  // X renders all popups/menus inside <div id="layers">.
  function getRoot() {
    return document.getElementById("layers") || document.body;
  }

  // Smallest element inside `root` whose trimmed text matches `regex`
  // (a matching element that contains no other matching element).
  function findSmallest(root, regex) {
    const matches = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.textContent || "").trim();
      if (text && regex.test(text)) matches.push(node);
    }
    for (const el of matches) {
      if (!matches.some((other) => other !== el && el.contains(other))) return el;
    }
    return null;
  }

  function lowestCommonAncestor(a, b) {
    const seen = new Set();
    for (let n = a; n; n = n.parentElement) seen.add(n);
    for (let n = b; n; n = n.parentElement) if (seen.has(n)) return n;
    return null;
  }

  // Walk up from `node` to the direct child of `ancestor`.
  function childContaining(ancestor, node) {
    let n = node;
    while (n && n.parentElement !== ancestor) n = n.parentElement;
    return n;
  }

  function tryReorder() {
    const root = getRoot();
    const copyLabel = findSmallest(root, COPY_RE);
    const chatLabel = findSmallest(root, CHAT_RE);
    if (!copyLabel || !chatLabel) return; // menu not open yet

    const parent = lowestCommonAncestor(copyLabel, chatLabel);
    if (!parent) return;

    const copyRow = childContaining(parent, copyLabel);
    const chatRow = childContaining(parent, chatLabel);
    if (!copyRow || !chatRow || copyRow === chatRow) return;

    // Give every sibling an explicit order matching its current position, so
    // the rows we don't touch stay put.
    const siblings = Array.prototype.filter.call(parent.children, (n) => n.nodeType === 1);
    siblings.forEach((el, i) => {
      if (el.style.order === "") el.style.order = String(i);
    });

    const copyOrder = Number(copyRow.style.order);
    const chatOrder = Number(chatRow.style.order);
    if (copyOrder < chatOrder) return; // already in the order we want

    // Swap just the order values of the two rows.
    copyRow.style.order = String(chatOrder);
    chatRow.style.order = String(copyOrder);
    log("reordered: Copy link is now above Send via Chat");
  }

  // Coalesce bursts of mutations into one check per frame.
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      try { tryReorder(); } catch (e) { log("error", e); }
    });
  }

  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  schedule();

  log("loaded on", location.href);
})();
