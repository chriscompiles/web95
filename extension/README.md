# Web95 — v0.3.1

Browse the modern web like it's 1995. A Chrome extension that keeps every site working
but gives it a classic Windows 95 look.

## Install (2 minutes, on a laptop or desktop)

1. Unzip the Web95 zip somewhere you'll keep it (e.g. Documents/web95).
2. In Chrome, go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped `web95` folder (the one with `manifest.json` in it).
5. Pin Web95 from the puzzle-piece menu, then open any website.

To update later, replace the folder's files and click the ↻ reload icon on the Web95 card.

## What it does

**The reskin**
- Grey "Netscape" page (or white), Times New Roman text, blue underlined links that turn purple once visited
- Square corners, no drop shadows, gradients or glassy blur
- Dark mode and brand colours get flattened onto a 1996 palette (colourful bits snap to the 216 "web-safe" colours)
- Win95 bevelled buttons, sunken text boxes, dropdowns, tick boxes and radio buttons
- Win95 scrollbars with the dotted track and arrow buttons
- Navy text highlight and pixel-art mouse pointers (arrow and pointing hand)

**The browser window**
- Title bar, menu bar, toolbar, address bar and status bar around every page
- Back, Forward, Stop, Refresh, Home, Search, History and Print all work
- Type a web address or search words in the Address bar and press Enter
- The status bar shows where a link goes when you hover it, with a loading bar and a spinning globe
- **Go > This Site in 1996 / 1999 / 2003** opens the site on the Wayback Machine
- **Favorites** has a few classic sites from the archive (and Space Jam, which is still online)
- The minimise button switches to compact toolbars; the close button hides the frame

**GeoCities mode** (Effects tab, or View > GeoCities Mode)
- Starfield or blue-sky tiles, Comic Sans headings, rainbow dividers
- Sparkly mouse trail, under-construction sign and a hit counter
- A scrolling welcome message in the status bar

**Dial-up pictures** (Effects tab, or View > Dial-up Pictures)
- Pictures load line by line at 56k, 28.8k or 14.4k; big ones start blurry

**Controls**
- Click the Web95 icon for settings: on/off, frame, compact toolbars, pointers, grey/white page, home page
- "Leave this site looking modern" turns it off for one website
- **Alt+Shift+9** switches Web95 on and off (change it at `chrome://extensions/shortcuts`)

## Known rough edges

- Very app-like sites (Google Docs, Figma, Maps, web games) draw on a canvas, so only the frame changes.
- The frame takes ~136px of screen height; use compact toolbars or close the frame on small screens.
- Sites with their own fixed headers are nudged below the frame. A few unusual layouts may overlap slightly.
- Hover colours that a site changes on the fly aren't always flattened.

## Changelog

**0.3.1**
- Fixed dark panels staying black on X and other web apps that build the page after it loads

**0.3**
- GeoCities mode and dial-up pictures, with a new Effects tab in settings
- Fixed the loading bar flickering on apps that rewrite their address (like Google Maps)

**0.2**
- Map-style pages (Google Maps and other full-screen apps): search boxes and side panels no longer hide under the window frame. Overlay headers placed at the very top of a page are moved down too.
- Search boxes like Google's are now a single sunken Win95 field, and see-through "fade" effects are removed (including ones drawn with ::before/::after).
- Logo and icon links (like the BBC blocks) keep their own colours instead of turning link-blue; light icons made for dark mode turn black so they stay visible.
- Lighter checking for hidden headers, so very long pages stay fast.

**0.1**
- First version: reskin, retro browser window, settings, Alt+Shift+9 shortcut.

## How it's built

- `content/retro.css` — the reskin, injected before the page paints
- `content/content.js` — settings, background-colour mapping, moving fixed headers below the frame
- `content/frame.js` — the browser window (in a closed shadow root so pages can't restyle it)
- `content/geo.js` — GeoCities extras: sparkle trail, under-construction sign, hit counter
- `content/assets.js` — pixel-art icons as data URIs (generated)
- `popup/` — the Web95 Properties window
- `background.js` — keyboard shortcut, search, history and new-window actions

All artwork is original pixel art drawn for this project.
