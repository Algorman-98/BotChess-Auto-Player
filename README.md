# BotChess Universal

Manifest V3 Chrome extension with two modes:

- **Coach mode:** analyse a position from any chess website by pasting its complete FEN into the extension popup. Stockfish runs locally in an extension worker; the best move and available evaluation are shown in a small on-page panel.
- **Auto-play mode:** currently enabled only for Chess.com computer/bot routes (`/play/computer` and `/play/bots`). It is intentionally not enabled on human, live, daily, tournament, or club games.

## Install

1. Use **Code → Download ZIP** and extract the repository.
2. Run `setup.bat` on Windows to download the Stockfish.js 19.0.2 Lite single-threaded JS and WASM files into `engine/`.
3. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the extracted folder containing `manifest.json`.
4. Pin BotChess Universal to the toolbar.

## Coach mode on other chess sites

1. Open a position on the chess website.
2. Copy/export its FEN (look for board export, analysis, or share-position options).
3. Click BotChess Universal, paste the complete FEN, and press **Analyse position with Stockfish**.
4. The result appears in a small panel on the webpage.

A FEN must include the board, side to move, castling rights, en-passant square, halfmove clock, and fullmove number. If a site does not expose FEN, use its board export feature or a trusted FEN converter. The extension does not currently scrape every site's private application state.

## Website compatibility

| Website | Coach mode | Automatic play |
|---|---|---|
| Chess.com | FEN import; board position bridge | Computer/bot routes only |
| Lichess | FEN import | Not yet supported |
| Chess.org | FEN import | Not yet supported |
| Other chess websites | FEN import | Not yet supported |

## Technical layout

- `page-bridge.js`: Chess.com page-context bridge for reading its current FEN and board orientation.
- `content.js`: universal content script; provides the on-page analysis status and bot-only Chess.com move input.
- `background.js` and `offscreen.html/js`: local Stockfish worker host.
- `popup.html/js/css`: coach FEN input, bot auto-play toggle, engine strength, and delay.
- `setup.bat`: downloads the engine files from the upstream release.

## Important limitations

This is a multi-site **coach** now, not a fully universal auto-player. Every chess website has different board markup, internal state, move input, promotion UI, and bot/human route conventions. Dedicated adapters must be implemented and tested per site before enabling auto-play there. Synthetic browser events may also be rejected by a website. This code has not been end-to-end tested against live Chess.com, Lichess, or Chess.org games. Always follow each site's rules.

## Engine attribution

Stockfish.js 19.0.2 is distributed under GPL-3.0. The engine files are not committed here; `setup.bat` downloads them from the upstream release. See `THIRD_PARTY_NOTICES.txt` and https://github.com/nmrugg/stockfish.js.