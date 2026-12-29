/*
 * Video finder (runs in the page's own context)
 * ---------------------------------------------
 * X streams videos in pieces, so the page never holds a downloadable file.
 * X's API responses do list the full MP4 files for each video, though, so this
 * script reads those responses as X loads them, picks the highest-bitrate MP4
 * of every video, and hands the list to video-download.js.
 *
 * It only reads responses; it never changes or delays them.
 */
(() => {
  "use strict";

  const MESSAGE = "xfmm-videos";
  const API_RE = /\/graphql\/|\/i\/api\//;
  const STATUS_RE = /\/status\/(\d+)\/video\/(\d+)/;

  function bestMp4(videoInfo) {
    let best = null;
    for (const v of (videoInfo && videoInfo.variants) || []) {
      if (v.content_type !== "video/mp4" || !v.url) continue;
      if (!best || (v.bitrate || 0) > (best.bitrate || 0)) best = v;
    }
    return best;
  }

  function collect(json) {
    const found = [];
    const seen = new Set();
    (function walk(o) {
      if (!o || typeof o !== "object") return;
      if (o.video_info && o.type === "video" && typeof o.expanded_url === "string") {
        const m = o.expanded_url.match(STATUS_RE);
        const best = bestMp4(o.video_info);
        if (m && best) {
          const key = m[1] + "/" + m[2];
          if (!seen.has(key)) {
            seen.add(key);
            found.push({
              tweetId: m[1],
              index: Number(m[2]),
              url: best.url.replace(/&amp;/g, "&"),
              bitrate: best.bitrate || 0,
            });
          }
        }
      }
      for (const k in o) walk(o[k]);
    })(json);
    return found;
  }

  function handle(text) {
    if (!text || text.indexOf("video_info") === -1) return;
    try {
      const videos = collect(JSON.parse(text));
      if (videos.length) window.postMessage({ source: MESSAGE, videos }, location.origin);
    } catch (_) { /* not JSON, ignore */ }
  }

  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const promise = origFetch.apply(this, arguments);
    try {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (API_RE.test(url)) {
        promise.then((res) => res.clone().text().then(handle)).catch(() => {});
      }
    } catch (_) { /* never break X's own request */ }
    return promise;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    try {
      if (API_RE.test(String(url))) {
        this.addEventListener("load", () => {
          try {
            if (this.responseType === "" || this.responseType === "text") handle(this.responseText);
          } catch (_) { /* ignore */ }
        });
      }
    } catch (_) { /* ignore */ }
    return origOpen.apply(this, arguments);
  };
})();
