// Saves videos through the browser's download manager, so large files download
// with normal progress instead of being held in the page's memory.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== "download-videos") return;
  const items = (msg.items || []).filter((it) => /^https:\/\/video\.twimg\.com\//.test(it.url));
  if (!items.length) {
    sendResponse({ ok: false, error: "no video URL" });
    return;
  }
  Promise.all(items.map((it) => chrome.downloads.download({
    url: it.url,
    filename: it.filename.replace(/[^\w.-]/g, "_"),
    conflictAction: "uniquify",
  })))
    .then(() => sendResponse({ ok: true }))
    .catch((err) => sendResponse({ ok: false, error: String(err && err.message || err) }));
  return true; // reply comes later
});
