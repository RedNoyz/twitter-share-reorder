# X / Twitter Share Menu Reorder

A tiny Chrome extension that swaps the position of **Copy link** and **Send via Chat**
in the share popup that opens when you click the share button on X (Twitter).

Before → After:

```
Send via Chat           Copy link
Copy link        →      Send via Chat
Share post via …        Share post via …
Post Video              Post Video
Download video          Download video
```

## How to install (load unpacked)

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select this folder (`twitter_fmm`).
5. Open [x.com](https://x.com), click a post's share button — **Copy link** is now first.

After editing any file, click the **reload** (↻) icon on the extension card in
`chrome://extensions`, then refresh the X tab.

## How it works

X builds the share menu on the fly when you click share. `content.js` uses a
`MutationObserver` to detect when a `[role="menu"]` containing both items appears,
then swaps the two items in the DOM. Each menu is processed once (marked with
`data-fmm-swapped="1"`).

No permissions beyond running a content script on `x.com` / `twitter.com`. No
network access, no data collection.

## Customizing

To reorder different items, change the matchers near the top of `content.js`:

```js
const COPY_RE = /copy link/i;
const CHAT_RE = /send via/i;
```
