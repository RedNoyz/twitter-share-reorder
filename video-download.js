/*
 * "Download video" for X / Twitter's share menu
 * ---------------------------------------------
 * Adds "Download video" under "Copy link" when the post has a video. It
 * downloads the highest-quality MP4 that X offers (from video-hook.js),
 * through the browser's download manager.
 *
 * The new row is a clone of X's own "Copy link" row, so it matches X's style.
 * content.js keeps it right under "Copy link" after reordering the menu.
 */
(() => {
  "use strict";

  const MESSAGE = "xfmm-videos";
  const MARK = "data-video-download-item";
  const COPY_RE = /^copy link$/i;
  const SVG_PATH = "M11 2h2v11.59l3.8-3.8 1.4 1.42L12 17.4l-6.2-6.2 1.4-1.42 3.8 3.8zM3 15h2v4h14v-4h2v6H3z";

  const norm = (s) => (s || "").replace(/\s+/g, " ").trim();

  // ---- Videos reported by video-hook.js ----------------------------------

  const videosByTweet = new Map(); // tweetId -> Map(index -> url)
  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || e.data.source !== MESSAGE) return;
    for (const v of e.data.videos || []) {
      if (!videosByTweet.has(v.tweetId)) videosByTweet.set(v.tweetId, new Map());
      videosByTweet.get(v.tweetId).set(v.index, v.url);
    }
  });

  // ---- Which post's share button was pressed -----------------------------

  // The first /status/ link above the button is the post's own timestamp link;
  // links of a quoted post come later in the page.
  function postFor(button) {
    for (let n = button; n && n.querySelector; n = n.parentElement) {
      for (const a of n.querySelectorAll('a[href*="/status/"]')) {
        const m = (a.getAttribute("href") || "").match(/^\/([^/]+)\/status\/(\d+)/);
        if (m) return { user: m[1], id: m[2] };
      }
    }
    const m = location.pathname.match(/^\/([^/]+)\/status\/(\d+)/);
    return m ? { user: m[1], id: m[2] } : null;
  }

  let currentPost = null;
  function onShareButton(e) {
    const button = e.target.closest && e.target.closest(
      'button[data-engagement-action="share"], button[aria-label="Share"], button[aria-label="Share post"]'
    );
    if (button) currentPost = postFor(button);
  }
  document.addEventListener("pointerdown", onShareButton, true);
  document.addEventListener("click", onShareButton, true);

  // ---- Menu row -----------------------------------------------------------

  function setLabel(row, text) {
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (norm(node.nodeValue)) { node.nodeValue = text; return; }
    }
  }

  function closeMenu(el) {
    if (!el.isConnected) return;
    el.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true,
    }));
  }

  function download(post, videos) {
    const many = videos.size > 1;
    const items = [...videos.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([index, url]) => ({
        url,
        filename: `${post.user}_${post.id}${many ? "_" + index : ""}.mp4`,
      }));
    return chrome.runtime.sendMessage({ type: "download-videos", items }).then((res) => {
      if (!res || !res.ok) throw new Error((res && res.error) || "no response");
    });
  }

  function createRow(copyRow, post, videos) {
    // Clone the row's wrapper too if X wraps each row in its own <div>, so the
    // new row sits at the same level as the others.
    const wrapped = copyRow.parentElement.children.length === 1;
    const source = wrapped ? copyRow.parentElement : copyRow;
    const el = source.cloneNode(true);
    const row = wrapped ? el.firstElementChild : el;

    el.setAttribute(MARK, "");
    el.setAttribute("data-place-after-copy", "");
    el.style.order = "";
    row.removeAttribute("id");
    row.removeAttribute("data-highlighted");
    setLabel(row, videos.size > 1 ? `Download videos (${videos.size})` : "Download video");

    const svg = row.querySelector("svg");
    if (svg) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", SVG_PATH);
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.removeAttribute("data-icon");
      svg.replaceChildren(path);
    }

    row.addEventListener("mouseenter", () => row.setAttribute("data-highlighted", ""));
    row.addEventListener("mouseleave", () => row.removeAttribute("data-highlighted"));

    let busy = false;
    row.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      busy = true;
      setLabel(row, "Starting download…");
      try {
        await download(post, videos);
        setLabel(row, "Download started");
        setTimeout(() => closeMenu(row), 500);
      } catch (err) {
        console.warn("[video-download] failed:", err);
        setLabel(row, "Download failed");
        busy = false;
      }
    });
    return { el, source };
  }

  function addRow() {
    if (!currentPost) return;
    const videos = videosByTweet.get(currentPost.id);
    if (!videos || !videos.size) return; // not a video post
    for (const menu of document.querySelectorAll('[role="menu"]')) {
      if (menu.querySelector(`[${MARK}]`)) continue;
      const copyRow = [...menu.querySelectorAll('[role="menuitem"]')]
        .find((item) => COPY_RE.test(norm(item.textContent)));
      if (!copyRow) continue;
      const { el, source } = createRow(copyRow, currentPost, videos);
      source.after(el);
    }
  }

  new MutationObserver(addRow).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
})();
