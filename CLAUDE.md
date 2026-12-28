# ScaleTune Studio

**The same app with a different face.** Carl's words, 28-12-2026: *"acho que
está muito básico. botões muito grandes etc. pelas apps que tenho visto não
parece muito moderno."* This repository exists to answer that without putting
the one his testers use at risk.

    the studio   https://carlminnemann.github.io/scaletune-studio/  ← this one
    the lab      https://carlminnemann.github.io/scaletune-lab/     ← what people use
    the old app  https://carlminnemann.github.io/Scaletune/         ← his own

Cut from the lab on 28-12-2026 with its whole history, so `git log` still
knows why anything here is the way it is.

## What this is for, and what it is not

**It is a candidate successor, not a twin.** The lab is still the app: the
testers are there and only there, and nothing here reaches them until this one
replaces it. That is the same bargain the lab had with the old app, and it
ended the only way it can end — one of them won.

**So it is not maintained in parallel.** Carl is one person with 15 000 lines
in front of him. A bug fixed here does not reach the lab and will not be
copied across by hand: if something matters to the people practising today, it
is fixed in the lab, and this repository takes it when it takes everything
else. Two living copies is the trap (see the standing decision: one
repository, several build targets, never several copies of the source).

**If it loses, it is deleted.** Not kept around half-finished.

## Three files, not one

The lab is a single 15 797-line `index.html`. Here it is split, because the
work is a redesign and a redesign that has to be done inside the engine is a
redesign that will not be done:

    index.html   1 031 lines   the skeleton — what is on the screen
    app.css      2 460 lines   the look — this is the work
    app.js      12 304 lines   the engine — audio, scales, exercises, i18n

The engine is not the subject. Audio scheduling, the samplers, the scale and
chord tables, the 782 keys in seven languages, the exercise drawer and the
sharing by link and code all came across working and are to be left working.

Two things stayed where they were, and both on purpose:

- **The pre-paint bootstrap is still inline in `<head>`.** It sets the theme,
  the brightness and the language before the first frame. An external file
  would cost a round trip before that frame, which is the very flash it is
  there to prevent.
- **`app.js` is a plain `<script src>` at the end of the body**, not a module
  and not deferred. Classic scripts share one global lexical scope and run in
  the order they are written, so splitting the file changed nothing about how
  the code behaves. Add `type="module"` and half the app stops seeing the
  other half.

## The one rule that is not about design

**All three addresses are on the same domain**, and a browser keeps what a page
stores by domain, not by address. Every key this app writes carries `studio`
in its name — `scaletune-studio-exercises`, `scaletune-studio-theme` — and so
does its offline cache (`scaletune-studio-v1`). Break that and this app starts
writing into the drawer of somebody who is testing on the lab, on the same
phone. There is no undo for that.

The name on the screen wears a `studio` mark for the same reason: a screenshot
has to say which one it came from, and so does `APP_VERSION`, stamped
`studio-`.

**To move an exercise between the two, use the app's own sharing** — `↗` on a
row gives a code, `↓ Receive` takes it. That is what it is for, it crosses the
storage boundary properly, and it is a test of the feature every time.

## What is being redesigned, and what is being kept

What Carl is unhappy with is the surface: buttons too big, too plain, dated
beside what he sees in other apps. What the lab's design got right, and what a
new face still has to do, is underneath it — these were measured against a
teacher's hands, often holding an instrument:

- **A screen is a choice or a question, never both.** A mode is boxes; a box
  opens a panel of boxes; a box there opens one page with one question on it.
  Back closes one level.
- **A target has to be hittable.** The buttons are big because a finger is
  big, a phone is on a music stand, and the other hand is holding something.
  Smaller is only better until the tap lands on the wrong control mid-bar.
- **A box says its name and nothing else**, and the value lives on the page it
  opens.
- **The transport has its own display.** While it runs, the bar is drawn big
  above everything: a page is for setting, a running screen is for looking at.

Everything about how it *looks* — the card treatment, the shadows, the
spacing, the type, the colour, the density, the motion — is open, and that is
the point of this repository. Carl's palettes come across as they are; changing
them is his call, not a side effect of a restyle.

## Everything else

The conventions, the deploy ritual, the i18n key parity and what a saved
exercise is made of are the app's, unchanged: read `CLAUDE.md` in the Scaletune
repository. The ritual is the same here and still mandatory, with one thing
moved: `APP_VERSION` now lives in `app.js`, not in `index.html`, and `CACHE`
in `sw.js` is bumped with it, together, in the same commit. A language pack is
fetched with `?v=APP_VERSION`, so a version that is not bumped serves
yesterday's words from the browser's own cache and reads exactly like a change
that did not happen.
