/*
 * "Copy Image" for X / Twitter's photo right-click menu
 * ------------------------------------------------------
 * Adds "Copy Image" above "Copy photo link". It copies the original-quality
 * image, not the resized version shown in the timeline.
 *
 * The new row is a clone of X's own "Copy photo link" row, so it picks up X's
 * styling and theme. The browser clipboard only accepts PNG, so JPEGs are
 * converted at full resolution (lossless).
 */
(() => {
  "use strict";

  const LINK_RE = /^copy (photo|image) (link|address)$/i;
  const MARK = "data-copy-image-item";
  const SVG_PATH =
    "M8 2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m0 2v12h12V4zM2 7h2v13h13v2H4a2 2 0 0 1-2-2z";

  const norm = (s) => (s || "").replace(/\s+/g, " ").trim();

  // ---- Which image was right-clicked ------------------------------------

  // X covers photos with a transparent link, so the event target often isn't
  // the <img>. Walk up until an ancestor holds a photo under the pointer.
  function findImage(target, x, y) {
    for (let n = target; n && n.querySelectorAll; n = n.parentElement) {
      if (n.matches('img[src*="pbs.twimg.com/media/"]')) return n;
      for (const img of n.querySelectorAll('img[src*="pbs.twimg.com/media/"]')) {
        const r = img.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return img;
      }
    }
    return null;
  }

  let imageSrc = null;
  document.addEventListener("contextmenu", (e) => {
    const img = findImage(e.target, e.clientX, e.clientY);
    imageSrc = img ? img.src : null;
  }, true);

  // ---- Fetching and copying ---------------------------------------------

  // Best quality first. X answers 404 for formats the upload doesn't have, so
  // asking for PNG first finds the lossless original when there is one.
  function candidateUrls(src) {
    const url = new URL(src);
    const base = url.origin + url.pathname.replace(/(\.\w+)?(:\w+)?$/, "");
    const ext = (url.pathname.match(/\.(\w+)/) || [])[1];
    const shown = url.searchParams.get("format") || ext || "jpg";
    const formats = [...new Set(["png", shown, "jpg"])];
    return [
      ...formats.map((f) => `${base}?format=${f}&name=orig`),
      `${base}?format=${shown}&name=4096x4096`,
      src,
    ];
  }

  async function fetchBest(src) {
    for (const url of candidateUrls(src)) {
      try {
        const res = await fetch(url, { credentials: "omit" });
        if (!res.ok) continue;
        const blob = await res.blob();
        if (blob.type.startsWith("image/")) return blob;
      } catch (_) { /* try the next one */ }
    }
    throw new Error("could not download the image");
  }

  async function getPng(src) {
    const blob = await fetchBest(src);
    if (blob.type === "image/png") return blob;
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0);
    bitmap.close();
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG conversion failed"))), "image/png");
    });
  }

  // ---- Menu row -----------------------------------------------------------

  function closeMenu(row) {
    if (!row.isConnected) return;
    row.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true,
    }));
  }

  function setLabel(row, text) {
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (norm(node.nodeValue)) { node.nodeValue = text; return; }
    }
  }

  function createRow(linkRow, src) {
    const row = linkRow.cloneNode(true);
    row.setAttribute(MARK, "");
    row.removeAttribute("id");
    row.removeAttribute("data-highlighted");
    setLabel(row, "Copy Image");

    const svg = row.querySelector("svg");
    if (svg) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", SVG_PATH);
      path.setAttribute("fill-rule", "evenodd");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.removeAttribute("data-icon");
      svg.replaceChildren(path);
    }

    // X's hover style only applies to rows carrying this attribute.
    row.addEventListener("mouseenter", () => row.setAttribute("data-highlighted", ""));
    row.addEventListener("mouseleave", () => row.removeAttribute("data-highlighted"));

    let busy = false;
    row.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      busy = true;
      setLabel(row, "Copying…");
      try {
        // Pass the promise straight in: write() must be called during the
        // click, before the download finishes, or the browser blocks it.
        await navigator.clipboard.write([new ClipboardItem({ "image/png": getPng(src) })]);
        setLabel(row, "Copied!");
        setTimeout(() => closeMenu(row), 500);
      } catch (err) {
        console.warn("[copy-image] failed:", err);
        setLabel(row, "Copy failed");
        busy = false; // allow another try
      }
    });
    return row;
  }

  function addRow() {
    if (!imageSrc) return;
    for (const item of document.querySelectorAll('[role="menu"] [role="menuitem"]')) {
      if (item.hasAttribute(MARK) || !LINK_RE.test(norm(item.textContent))) continue;
      if (item.closest('[role="menu"]').querySelector(`[${MARK}]`)) continue;
      item.parentElement.prepend(createRow(item, imageSrc));
    }
  }

  // MutationObserver callbacks run before paint, so the row never pops in late.
  new MutationObserver(addRow).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
})();
