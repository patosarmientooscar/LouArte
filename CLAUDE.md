# LouArte: sports photography portfolio

Client: LouArte, the sports photography of Lourenço Duarte Fernandes (football, basketball, volleyball, track and field at the University of New Haven). Site language: English. Photos only, no video. Facts allowed on the site are listed in PRODUCT.md.

## Run it
Needs a local server (ES modules do not open from a double click): `npx serve .`, or Live Server in VS Code.

## Rules (carried over from Evimes)
- Plain HTML + CSS + JS. Three.js 0.160.0 and Lenis, both local in `vendor/`. No React, no TypeScript, no build step.
- Always apply `impeccable`, `design-taste-frontend` and `high-end-visual-design`. Nothing may look like a template.
- Commit and tag before any large change. Surgical edits: do not rewrite what works.
- One `requestAnimationFrame` loop (`tick` in main.js). One WebGL canvas: one instanced draw call for cards and portrait pieces, then the lens pass. The exception is How we work (`ribbon.js`, delivered finished): its own canvas, drawn by the same loop (`ribbon.frame` in `tick`) only while it is on screen. Only one of the two canvases draws at a time: `tick` skips the site's cards while the ribbon comes in or fills the screen.
- Respect `prefers-reduced-motion` (class `still`: a normal page with a still hero and photo grids). Contrast AA, visible focus.
- Nothing invented: no clients, numbers, awards or quotes.
- Banned: Inter / Roboto / Arial, purple gradients, emoji, eyebrow labels, section numbers (except the three editing steps), arrows in buttons, fade-up on everything.

## Idea
The hero fills the screen: a photo, the heading "Built for the moment" in the gold of "legendary" for every photo (`GOLD` in config.js; still, no texture) and the athlete cut out in front of the letters. What an athlete hides stays as a gold outline with a light veil (`.claim-edge`), and on each photo some words stand in front (`over`, `overM` in config.js; `lift` puts a part of the athlete above everything, like the sprinter's arm): the heading must always be readable and a face never covered; photos slide sideways every 4 s. Then a white section comes up over it: "You play. We make it look legendary." is already there while photos are laid down beside it, out of focus towards the text so there is never a line between them. They become a carousel crossed by "We are built for big games" (black on the page, the hero's gold over the photos), a short river, four streams by sport and four light cards (soft shadow, no frame) under "Selected work", whose line is gold; the card under the mouse comes forward and the other three step back and fade (`heat` in ribbon.js, `:has()` in ribbon.css). A card opens all the photos of its sport in three columns on a solid dark page (`gallery` in main.js). From the cards a group of 48 is dealt into the editing program (Pick, Crop and Color can be pressed), then becomes Lourenço's silhouette, which turns into his portrait in one soft wave. The footer is almost black and never moves: it lies fixed under the page (`.foot`), and the last stretch of scroll (`body` padding, `--foot-h`) lifts the page off it. A Contact tab (`.cta`) stays on the right edge; it, the hero button and every `#contact` link open Book a game (`.talk`, a sheet from the right with a form and Instagram/TikTok). Sport is free text; the date has its own calendar (`.cal`), always month/day/year with weeks from Sunday, whatever the visitor's language. The form posts to Web3Forms with `CONFIG.formKey` (a free key web3forms.com emails to Lourenço; FormSubmit stopped answering on 9 Dec 2026). If sending fails or takes over 15 s, the note offers his email with the message already written. The footer's email and icons stay direct.

## Look
Black #000 and white #fff only; colour comes from the photos; the footer is almost black with grey type. Anton (`assets/fonts/anton.woff2`, one weight, capitals) for the logo and headings; Sofia Sans Extra Condensed (`assets/fonts/sofia-sans-extra-condensed.woff2`, variable weight) for lighter titles at 600 and text at 400-500, 22-24 px on desktop and 20 on a phone. The two families are `--display` and `--text` in style.css; main.js reads them from there for the canvas, so swapping the heading font is one line. Anton has no width axis: fitted headings are sized by font size. No bar: the logo stays on screen (two copies, cut where the white page passes under it), the hero has its own links that fill with gold on hover, and a glass bar (`.pill`) leaves on the way down and comes back on the way up. `--bar` is only the space kept free for the logo.

## Files
- `config.js`: contact details, photo list, captions, crop focus, the hero photos (`HERO`: shown width, player centre, top offset and darkening measured at 1440 x 900, plus the face and ball box that must stay on screen), the Editing before/after pair (`EDIT`). Start here.
- `photos/hero/ID.webp` and `photos/front/front-ID.webp`: each hero photo and its athlete cut out, same size in pixels, already darkened; `photos/hero-m` has both at 70% for phones. Always the real photo edge to edge: never widened, never with blurred or faded sides.
- `formations.js`: where each card sits in each shape (`FORMATIONS`) and how it travels between two shapes (`TRANSITIONS`, all through `stream()`).
- `stream.js`: `stream()`: delay by place in the line, a third of the line in the air, one shared path, cards turned towards the viewer, paper bend, flat landing.
- `timing.js`: shared numbers, easing and layout the page needs before the 3D part wakes.
- `gpu.js`: what keeps both scenes light. Photos load off the main thread (`photoArray`), a frame is drawn only if something moved (`watcher`), and the resolution steps down on a slow graphics chip (`pace`, `pixelRatio`).
- `tools/make-photos.py`: makes `photos/card` from `photos/full`. Run it after adding a photo or changing its focus (x, y) in config.js. Photos without the gallery stamp go in `NO_STAMP`.
- `cards.js`: instanced geometry, card shader (cut, mask clip, portrait wave `uWave`, edit grade and glass lens), lens blur pass.
- `main.js`: scroll timeline (stops from `data-scene`), hero (`heroBox`: where a photo sits; `heroDraw`: draws it; slides alternate direction), mounting the ribbon, editor interface, lightbox, menu, `tick`.
- `ribbon.js` + `ribbon.css`: the section after the hero, version 5. Every timing is in `SET`, in screens of scroll; the section sets its own height from `SET.total`. `lay`: the photos land; `open`: text and soft edge leave together. 42 cards only (`cols` x `rows`). Its photos are `RIBBON` in config.js, in the order football, basketball, volleyball, track, football... (always a multiple of four): the order decides each photo's stream. `COVERS`: the photo on each card.
- `tools/make-mask.mjs`: builds `assets/lou-mask.png` from `assets/lou.webp` (ffmpeg + Node, no paid service).

## Pointer and scroll
- The pointer (`.pointer`, main.js): a dot on the mouse and a ring a little behind, inverted over whatever is below; the ring opens over links and buttons; over anything that opens photos it is a gold disc saying View. Mouse only; the native cursor stays on touch screens. The ring's lag is drawn in `tick` (`pointerFrame`).
- Scroll: Lenis with `GLIDE` (main.js) and `wheelMultiplier`. Phones keep their own native scroll.

## Performance (keep it this way)
Tested on Intel UHD graphics. Never turn on multisampling (`antialias`, `samples`): it alone cost 7 ms a frame there. Card edges are smoothed in the shader (`cover`) and cards are drawn from back to front for that. No CSS `filter` or `backdrop-filter` on anything that moves; the one exception is the small glass bar, which does not exist while it is away. The heading is two still canvases drawn once per size (`claimMask`). Nothing off screen is drawn. The page opens with the heading in white, then the photo comes up behind it; there is no loading screen. Nothing heavy runs before the visitor does something: three.js, ribbon.js, cards.js and the card photos are fetched quietly after the page has loaded (`fetchAhead`) and started by the first touch, scroll, key or mouse move (`awake`). So main.js may only import config.js and timing.js (numbers and layout, no three.js); everything else is a dynamic import. Hero photos load one ahead; phones use `photos/hero-m` (70% size). Lighthouse on 8 Dec 2026: 100 in every category, phone and desktop.

## Phones (keep it this way)
- Photo and athlete are two canvases drawn together in `heroDraw`, from the same rectangle. Never go back to two `<img>`: on a phone they can get out of step and the athlete is seen twice.
- Phone framing is `m` in config.js, set by hand for each photo. Heights come from the stage (100svh, `--h`), not `innerHeight`, so nothing jumps when the address bar hides.
- The screen is never black: on a phone the first photo is also the CSS background of `.hero-stage` until the canvases are up, and class `plain` shows it anywhere if a script fails or takes more than 5 s.
- If a file fails (for example while GitHub Pages is updating), the page asks for all its files again and restarts once (`freshFiles`, `startAgain` in index.html, `fail` in main.js). The still version is only for that one load: never make it stick to the tab.
- Versions: every script and stylesheet is loaded with `?v=` (index.html, including the import map and `freshFiles`). Raise the number in all of them whenever any of those files changes, or phones will mix old and new files.

## How the timeline works
Each section with `data-scene="a,b"` gives one stop per name (`a*19,b*8` gives them unequal shares of the hold); a stop holds while its section is sticky, and cards fly between stops. The ribbon section has no stop: the `work` stop (on the hero) waits behind it. The cards wait in four piles exactly over the ribbon's last frame (`workCards` in timing.js gives both the same places) and are dealt into the program while the ribbon scrolls away; only then is the canvas above the page (`over` in `tick`). `.ground` is the white under Editing and About, below the canvas.

## Seen once, then short (keep it this way)
The transitions are told once, on the way down. Then `shorten` (main.js) gives the passed sections class `short`: the ribbon is three normal screens (the laid wall, drifting; `.rb-line`, the whole sentence "We are built for big games" over the turning photos, drawn by the same WebGL canvas and copied; and `.rb-work`, Selected work in plain HTML), Editing one screen with the finished photo (its steps run on their own clock, `edGo`), About one screen with the portrait as a picture. `tidy` decides when: at rest for what has been passed, on the way up for the section on screen; on touch only at rest with no finger down. Whatever is on screen must keep its exact place: the scroll is corrected by what the page lost. A reload tells everything again. The four cards and the portrait in HTML must match the canvas to the pixel (`placeWork`, `louBox`).

## Add a sport
1. Photos in `PHOTOS` and its name in `NAMES` (main.js). 2. `RIBBON` and `COVERS` (config.js). 3. One more stream: every 4 in `sortStreams` and `flow` (ribbon.js), `workCards` (timing.js), `workStack` (formations.js) and `L.work` (main.js). 4. A `.rb-tag` button with `data-sport` in index.html.

## Pending
- The Editing "before" is simulated in the shader. Put a real unedited frame in `EDIT.before` (config.js) before launch.
