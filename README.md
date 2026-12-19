# Web95

**Browse the modern web like it's 1995.**
*Best viewed in 800×600.*

Web95 is a Chrome extension that keeps every website working but gives it a classic Windows 95 look:
grey pages, Times New Roman, blue underlined links, bevelled buttons, chunky scrollbars, and a retro
browser window wrapped around every page.

![A modern landing page, before and with Web95](docs/landing-before-after.png)

**New in 0.3: GeoCities mode** (View › GeoCities Mode). Starfield or blue-sky tiles, Comic Sans headings,
a sparkly mouse trail, an under-construction sign, a hit counter and a scrolling message in the status bar:

![GeoCities mode on a dark-mode feed](docs/geocities-starfield.png)

<details>
<summary>More screenshots</summary>

GeoCities mode with the blue-sky tile:

![GeoCities mode, blue sky](docs/geocities-sky.png)

Dial-up pictures: images arrive line by line, and big ones start blurry, like progressive JPEGs over a 28.8k modem:

![A photo halfway through "downloading"](docs/dialup.png)


A dark-mode social feed, before and with Web95:

![A dark-mode feed, before and with Web95](docs/feed-before-after.png)

The menus work. **Go › This Site in 1996** opens whatever site you're on in the Wayback Machine:

![The Go menu](docs/go-menu.png)

Win95 scrollbars, buttons, tick boxes and radio buttons:

![Controls close-up](docs/controls-closeup.png)

The settings window:

![Web95 Properties](docs/settings.png) ![Web95 Properties, Effects tab](docs/settings-effects.png)

*(Screenshots use made-up demo pages from `test/pages`.)*
</details>

## Install

1. Download the zip from the [latest release](../../releases/latest) and unzip it somewhere you'll keep it.
2. In Chrome, go to `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped **`web95`** folder.
4. Pin Web95 from the puzzle-piece menu and open any website.

Works in Chrome, Edge, Brave, Arc and other Chromium browsers.
Prefer the source? Clone the repo (or **Code › Download ZIP**) and choose the `extension` folder in step 3.

**Updating:** download the new release, replace the old folder's files, then click ↻ on the Web95 card in
`chrome://extensions`. Your settings are kept.

## What it does

**The reskin**
- Netscape-grey (or white) pages, Times New Roman text, blue links that turn purple once visited
- Square corners; no drop shadows, gradients or glassy blur
- Dark mode and brand colours flattened onto a 1996 palette; colourful bits snap to the 216 web-safe colours
- Win95 buttons, sunken text boxes, dropdowns, tick boxes, radio buttons and scrollbars
- Navy text highlight and pixel-art mouse pointers

**The browser window**
- Title bar, menus, toolbar, address bar and status bar around every page
- Back, Forward, Stop, Refresh, Home, Search, History and Print all work
- Type a web address or search words in the Address bar
- The status bar shows where links go; a loading bar and spinning globe show page loads
- **Go › This Site in 1996 / 1999 / 2003** opens the current site on the Wayback Machine
- **Favorites** has a few classic sites from the archive
- Minimise for compact toolbars; close to hide the frame

**GeoCities mode** (Effects tab, or View › GeoCities Mode)
- Starfield or blue-sky tiled backgrounds, with light-on-dark text and cyan links on the starfield
- Comic Sans headings and rainbow dividers
- Sparkly mouse trail, under-construction sign and a per-site hit counter (each can be turned off)
- A scrolling welcome message in the status bar

**Dial-up pictures** (Effects tab, or View › Dial-up Pictures)
- Pictures load line by line, two at a time, at 56k, 28.8k or 14.4k
- Big pictures load like progressive JPEGs: a blurry pass, then they sharpen
- Pictures further down the page only start "downloading" when you scroll to them
- The status bar counts them in: "Downloading picture 3 of 7..."
- Speeds are sped up a little so browsing stays bearable

**Controls**
- Click the toolbar icon for settings: on/off, frame, compact toolbars, pointers, grey or white pages, home page, plus GeoCities and dial-up on the Effects tab
- Turn it off for individual websites
- **Alt+Shift+9** switches Web95 on and off (change it at `chrome://extensions/shortcuts`)

Web95 collects no data. Settings (and the hit counter's visit counts) are saved in Chrome's own extension storage.

## Known rough edges

- Canvas-drawn apps (Google Maps' map, Docs, Figma, games) only get the frame and the controls around them.
- The frame takes about 136px of height. Use compact toolbars or close the frame on small screens.
- Sites that change their hover colours on the fly aren't always flattened.

Found a site that looks broken? [Open an issue](../../issues) with a screenshot.

## Ideas for later

- More GeoCities tiles and a webring footer
- Modem handshake sounds
- Firefox version
- Chrome Web Store listing

## How it's built

```
extension/            ← the extension Chrome loads
  manifest.json         Manifest V3
  content/retro.css     the reskin, injected before the page paints (generated)
  content/content.js    settings, colour flattening, keeping fixed headers clear of the frame
  content/frame.js      the retro browser window, in a closed shadow root
  content/geo.js        GeoCities extras: sparkle trail, under-construction sign, hit counter
  content/assets.js     pixel-art icons as data URIs (generated)
  popup/                the Web95 Properties window
  background.js         keyboard shortcut, search, history, new window
src/
  retro.css             stylesheet template
  pixels.py             all the pixel art: cursors, scrollbar arrows, toolbar icons, globe, GeoCities tiles and badges
build.py                regenerates retro.css, assets.js and the icons from src/
test/                   demo pages and Puppeteer checks
```

Rebuild after editing anything in `src/`:

```sh
pip install pillow
python3 build.py
```

Run the screenshot and regression checks (needs Chrome or Chromium; set `CHROME=/path/to/chrome` if it isn't at `/usr/bin/google-chrome`):

```sh
cd test
npm install
python3 -m http.server 8765 &      # serves the demo pages
npm run shots                       # before/after screenshots into ../preview
npm run interact                    # status bar, compact mode, on/off, per-site
npm run v2                          # Maps-, Google- and BBC-style layouts
npm run v3                          # GeoCities mode, dial-up pictures, address-rewriting apps
npm run xlike                       # a busy, late-theming, X-style app gets flattened
npm run restyle                     # how long 4,000 new dark posts take to restyle
npm run perf                        # long-task timing on a 76,000-element page
```

All artwork is original pixel art drawn for this project. The bevel styling was inspired by
[98.css](https://github.com/jdan/98.css).

## Changelog

**0.3.1**
- Fixed: on sites that build their page after it loads (X and most web apps), new content wasn't restyled, so dark-mode panels stayed black with invisible text. Web95 now keeps watching for new content and for elements that change colour later (late themes, hover states).

**0.3.0**
- GeoCities mode: starfield or blue-sky tiles, Comic Sans headings, rainbow dividers, sparkly mouse trail, under-construction sign, per-site hit counter and a scrolling status-bar message
- Dial-up pictures: images load line by line at 56k, 28.8k or 14.4k, big ones blurry-then-sharp, with progress in the status bar
- New Effects tab in the settings window, and both modes in the View menu
- Fixed: the loading bar no longer flickers on apps that rewrite their address as you use them (like Google Maps)

**0.2.0**
- Map-style pages: search boxes and side panels no longer hide under the frame; top-of-page overlay headers move down too
- Wrapper-style search boxes (like Google's) become one sunken field; see-through fades removed, including `::before`/`::after`
- Logo and icon links keep their own colours; light dark-mode icons turn black
- Lighter checks for hidden headers, so very long pages stay fast

**0.1.0**
- First version: reskin, retro browser window, settings window, Alt+Shift+9 shortcut

## License

[MIT](LICENSE). Not affiliated with or endorsed by Microsoft. Windows is a trademark of Microsoft Corporation.
