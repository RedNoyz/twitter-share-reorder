# X / Twitter Share Menu Reorder

A tiny Chrome/Edge extension that swaps the position of **Copy link** and
**Send via Chat** in the share popup on X (Twitter), so that **Copy link**
sits on top.

```
 Before                After
 ───────────────       ───────────────
 Send via Chat         Copy link
 Copy link        →    Send via Chat
 Share post via …      Share post via …
 Post Video            Post Video
 Download video        Download video
```

It also adds **Copy Image** to the top of the menu you get when right-clicking a
photo. It copies the original-quality image to your clipboard
([`copy-image.js`](copy-image.js)).

On posts with a video, the share menu also gets **Download video** right under
**Copy link**. It saves the highest-quality MP4 that X offers
([`video-download.js`](video-download.js), with
[`video-hook.js`](video-hook.js) reading the video list from X's own data).

> Unofficial. Not affiliated with, endorsed by, or sponsored by X Corp.

## Install (load unpacked)

This extension is distributed as source — install it in a few seconds:

1. **Download the code**
   - Click the green **Code** button on GitHub → **Download ZIP**, then unzip it.
   - *(or)* `git clone https://github.com/RedNoyz/twitter-share-reorder.git`
2. Open your browser's extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Turn on **Developer mode** (toggle, top-right in Chrome / left sidebar in Edge).
4. Click **Load unpacked** and select the unzipped folder (the one containing
   `manifest.json`).
5. Go to [x.com](https://x.com), click a post's share button — **Copy link** is
   now first. ✅

After editing any file, click the **reload ↻** icon on the extension card, then
refresh the X tab.

## How it works

X builds the share menu on the fly when you click share, so
[`content.js`](content.js) watches the page with a `MutationObserver`. When the
menu appears, it finds the **Copy link** and **Send via Chat** rows *by their
visible text* (not by class names, which X changes often) and swaps them.

Because X is a React app that snaps DOM nodes back to its own order, the swap is
done with the CSS `order` property on the two flex rows instead of moving the
nodes — React doesn't manage those inline styles, so the reorder is stable.

- **No data collection. No tracking.** The only network requests are downloading
  the photo or video from X's own servers when you click **Copy Image** or
  **Download video**.
- Access requested: run on `x.com` / `twitter.com`, and the **downloads**
  permission so videos are saved through the browser's download manager.

## Customizing

To reorder different items, edit the two matchers near the top of
[`content.js`](content.js):

```js
const COPY_RE = /^copy link$/i;   // "Copy link"
const CHAT_RE = /^send via\b/i;   // "Send via Chat"
```

Set `DEBUG = false` in the same file to silence the console messages.

## License

[MIT](LICENSE)
