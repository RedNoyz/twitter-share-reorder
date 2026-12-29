/*
 * X / Twitter Share Menu Reorder
 * --------------------------------
 * Puts "Copy link" above "Send via Chat" in the share popup.
 *
 * X is a React app. Physically swapping the DOM nodes doesn't stick — React's
 * reconciler restores its own order on the next render. So instead of moving
 * nodes, we set the CSS `order` property on the two rows (making their parent
 * a flex column if it isn't one already). React doesn't manage those inline
 * styles, so the reorder is stable.
 *
 * Items are located by their visible TEXT (with a few wording variants), so
 * this keeps working when X changes class names, roles or nesting.
 *
 * If it ever stops working, open DevTools (F12) → Console, set the level to
 * include "Verbose", open a share menu and look for "[share-menu-reorder]"
 * lines — they list the menu items the script saw.
 */
(() => {
  "use strict";

  // Flip to false to silence the console messages once it's working.
  const DEBUG = true;
  const log = (...a) => { if (DEBUG) console.debug("[share-menu-reorder]", ...a); };

  // Label variants, most specific first.
  const COPY_RES = [
    /^copy link$/i,                          // "Copy link"
    /^copy link to (post|tweet)$/i,          // "Copy link to post"
    /^copy (the )?link\b/i,                  // any other "Copy link …"
  ];
  const CHAT_RES = [
    /^send via (chat|direct message|dm)$/i,  // "Send via Chat" / "Send via Direct Message"
    /^(send|share) (via|in|with|to|as) (a )?(chat|direct message|dm|message)\b/i,
    /^send via\b/i,
    /^(chat|message|send)$/i,
  ];

  const norm = (s) => (s || "").replace(/\s+/g, " ").trim();

  // Containers that can hold the share popup. X normally renders popups in
  // <div id="layers">, but fall back to any open menu/dialog.
  function getRoots() {
    const roots = Array.from(document.querySelectorAll('#layers, [role="menu"], [role="dialog"]'));
    // Drop roots nested inside another root to avoid scanning twice.
    return roots.filter((r) => !roots.some((o) => o !== r && o.contains(r)));
  }

  // Smallest element inside `root` whose normalized text matches `regex`
  // (a matching element that contains no other matching element).
  function findSmallest(root, regex) {
    const matches = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let node;
    while ((node = walker.nextNode())) {
      const text = norm(node.textContent);
      if (text && text.length < 80 && regex.test(text)) matches.push(node);
    }
    for (const el of matches) {
      if (!matches.some((other) => other !== el && el.contains(other))) return el;
    }
    return null;
  }

  function findFirst(root, regexes) {
    for (const re of regexes) {
      const el = findSmallest(root, re);
      if (el) return el;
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

  // `order` only works on flex/grid children. If X switched the menu to a
  // plain block layout, turn it into an equivalent vertical flex column.
  function ensureFlexColumn(parent) {
    const display = getComputedStyle(parent).display;
    if (/flex|grid/.test(display)) return;
    parent.style.display = "flex";
    parent.style.flexDirection = "column";
    log("made menu container a flex column (was display:", display + ")");
  }

  // Log what a half-matched menu contains, once per menu, to help fix labels.
  const reported = new WeakSet();
  function reportUnmatched(root, copyLabel, chatLabel) {
    const menu = (copyLabel || chatLabel).closest('[role="menu"], [role="dialog"]') || root;
    if (reported.has(menu)) return;
    reported.add(menu);
    const items = Array.from(menu.querySelectorAll('[role="menuitem"]')).map((el) => norm(el.textContent));
    log(
      "share menu found but couldn't match both rows.",
      { copyFound: !!copyLabel, chatFound: !!chatLabel, items: items.length ? items : norm(menu.textContent) }
    );
  }

  function reorderIn(root) {
    const copyLabel = findFirst(root, COPY_RES);
    const chatLabel = findFirst(root, CHAT_RES);
    if (!copyLabel && !chatLabel) return false; // no share menu here
    if (!copyLabel || !chatLabel) { reportUnmatched(root, copyLabel, chatLabel); return false; }

    const parent = lowestCommonAncestor(copyLabel, chatLabel);
    if (!parent) return false;

    const copyRow = childContaining(parent, copyLabel);
    const chatRow = childContaining(parent, chatLabel);
    if (!copyRow || !chatRow || copyRow === chatRow) return false;

    ensureFlexColumn(parent);

    // Give every sibling an explicit order matching its current position, so
    // the rows we don't touch stay put. Steps of 10 leave room for added rows.
    const siblings = Array.prototype.filter.call(parent.children, (n) => n.nodeType === 1);
    siblings.forEach((el, i) => {
      if (el.style.order === "") el.style.order = String(i * 10);
    });

    const copyOrder = Number(copyRow.style.order);
    const chatOrder = Number(chatRow.style.order);
    if (copyOrder > chatOrder) {
      // Swap just the order values of the two rows.
      copyRow.style.order = String(chatOrder);
      chatRow.style.order = String(copyOrder);
      log("reordered:", JSON.stringify(norm(copyLabel.textContent)), "is now above", JSON.stringify(norm(chatLabel.textContent)));
    }

    // Rows this extension adds (e.g. "Download video") go right under Copy link.
    const after = String(Number(copyRow.style.order) + 5);
    for (const el of siblings) {
      if (el.hasAttribute("data-place-after-copy") && el.style.order !== after) el.style.order = after;
    }
    return true;
  }

  function tryReorder() {
    for (const root of getRoots()) {
      if (reorderIn(root)) return;
    }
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
