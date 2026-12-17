# TD-05 · Laya, a motion library for the web

Manestream library site, **Teardown remix** track. The homepage of Laya ("rhythm"), a free, open-source
JavaScript motion library that does not exist. Every name, size, backer and code sample on the page is invented
sample content.

**Built from:** the Anime.js teardown study (`reverse-engineered/animejs/`). Every section and every move is
unchanged: the intro, the dial with its 18-segment ring, 180 ticks and easing curve, the word cycle in the
heading, the three.js engine and its one scroll-driven timeline, the toolbox labels and leader lines, the eight
feature chapters with their dial demos and code card, the modules countdown, the backers section, the progress
bar and the search. Only the dress changed: palette, type, module colours, copy, code samples and meta.

## What changed

| | Teardown study | TD-05 Laya |
| --- | --- | --- |
| Palette | warm charcoal `#252423`, red `#ff4b4b`, warm grey paper | night indigo `#161827`, turmeric `#f2bf58`, sand paper `#e9e2d2` |
| Module wheel | 18 hues starting at red | same 18 steps turned 40° and softened, starting at turmeric |
| 3D engine tones | peach, brown grey, near black | turmeric cream `#ffd98a`, slate indigo `#2e3550`, ink `#0f1120` |
| Sans | DINish | Bricolage Grotesque |
| Mono | JetBrains Mono | IBM Plex Mono |
| Buttons on the accent | white text | indigo text, for contrast on turmeric |
| Heading | "Animation engine for the web." | "Rhythm engine for the web." |
| Install | `npm i animejs` | `npm i @laya/core` |
| Code samples | the study's API names | Laya's own: `timeline`, `tween`, `stagger`, `layout`, `split`, `scope`, `svg.morph`, `svg.path` |
| Editor, Animator Kit, sponsors | product names of the study | Laya Studio, Laya Pro, backers (Chaiwala Labs in the one filled slot) |
| Footer | study credit | "A Manestream demo site with sample content." |

## Run it

```
python3 -m http.server 8080
```

`npm install && npm run build` writes `dist/` with the motion engine (MIT), three.js r159 and the fonts copied
from npm. The local `vendor/` and `fonts/` folders hold the same files, so the page also runs without a build.

## Deploy

Vercel project `ms-td-05-laya`, repo `td-05-laya`, root `.`, build `npm run build`, output `dist`, protection off.

## Rules it follows

- noindex, one H1, own title, meta and OG tags.
- Fonts self-hosted from Fontsource (OFL). Libraries vendored, so no CDN calls.
- Reduced motion skips the intro and holds the engine still; no WebGL keeps the page without the 3D engine.
- Module sizes are illustrative. Emails are placeholders and the newsletter form sends nothing.
- Status: **waiting-asset** until `images/og.jpg` is made from IMAGES.md.
