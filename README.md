# BotChess Auto Player

Manifest V3 Chrome extension that runs a local Stockfish engine on Chess.com computer/bot pages. It is intentionally limited to `/play/computer` and `/play/bots`; the content script exits on all other routes.

## Install

1. Download this repository with **Code → Download ZIP**, then extract it.
2. Double-click `setup.bat`. It downloads the official Stockfish.js 19.0.2 Lite single-threaded JavaScript and WebAssembly files into `engine/`.
3. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
4. Open a Chess.com computer/bot game, click the extension icon, choose engine depth and delay, then press **Start auto-play**.

## How it works

- `page-bridge.js` runs in the page's MAIN world and reads the current FEN from Chess.com's `wc-chess-board` game object.
- `content.js` only runs on the computer/bot URL routes, watches the position, asks Stockfish for a move, verifies the position has not changed, and attempts to play the move using board pointer events.
- `background.js` creates an extension offscreen document and routes requests to it.
- `offscreen.js` runs Stockfish in a local Web Worker, outside the website's page context.
- `popup.html`, `popup.css`, and `popup.js` provide the Start/Pause switch and settings.

## Limitations

Chess.com can change its board internals and input handling. Synthetic pointer events may be rejected by the site, and promotion handling depends on Chess.com's current UI. This project has been syntax-checked, but it has not been end-to-end tested in a live Chrome session here. Use it only in games against computer opponents, and check the site's rules before using automation.

## Engine attribution

Stockfish.js 19.0.2 is distributed under GPL-3.0. The engine binary is not committed to this repository; `setup.bat` downloads the two Lite single-threaded files directly from the upstream release. See `THIRD_PARTY_NOTICES.txt` and the upstream project at https://github.com/nmrugg/stockfish.js.
