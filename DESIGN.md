# Pale Blue · Web design

How the website looks and behaves on screen, as of 18 December 2026. The logo, colours and type for the brand are in `BRAND.md`; what each feature does is in `README.md`; how the code fits together is in `ARCHITECTURE.md`. The Mac app follows the same design (see its own `DESIGN.md`).

## Principles

- **The photo comes first.** Text and controls stay hidden except the brief credit on each new photo, or while the mouse moves or after a tap. A click or tap on the photo fades them away again.
- **Calm, never busy.** Slow drift, gentle transitions, nothing that blinks or bounces. Zen mode slows it all further.
- **One look for every control.** Round, frosted "glass" buttons: a dark see-through fill (`--glass`, black at 38%) with a thin white edge (`--line`) and a blurred backdrop. Pills (hint, notes, link buttons) use the same glass. The one accent colour is `--blue` (#3b82f6), for the chosen option and the main button.
- **Every photo is credited.** The photographer's name and links to Unsplash (or NASA's credit) are always part of the credit.
- **Plain words.** Labels say what happens, and tooltips give the keyboard shortcut.

## Where things are on screen

| Place | What sits there |
| --- | --- |
| Top left | The "❚❚ Paused · tap ▶ to play" pill (or "Space to play"), while paused |
| Top right | The hint pill, ⤢ full screen, ⚙︎ Settings; below them ⤓ download, ♥ Favorites, 👎 Not for me |
| Middle | ‹ previous, ❚❚ Pause / ▶ Play, › next, side by side. While playing, a thin white ring around Pause fills up until the next photo. "❚❚ Paused" or "▶ Playing" pops up just above it for a moment |
| Bottom left | The credit: category, title (serif), byline, place, the small map and local time, the link pills |
| Bottom right | Weather above the clock (both optional). They stay on, or fade away a chosen number of seconds after each new photo and come back with the controls. In portrait the credit sits just above them |

There's no ✕: a web page is closed with the browser. All controls stay clear of the notch, rounded corners and home bar (`env(safe-area-inset-*)`).

## Touch

Swipe left or right for the next or previous photo (the photo follows the finger), tap for the options, double-tap for ♥, press and hold for Settings. Touch screens get bigger targets (44 px). A short guide shows on the first visit.

## Settings

A frosted panel in five tabs, so each part fits a small screen:

| Tab | What's in it |
| --- | --- |
| Photos | Categories (folded to one line that says what's chosen; tap to open, with Edit list and Add your own), time on each photo, transition, filter |
| Zen & Sound | Zen mode, its sound and volume, Play it outside Zen mode too ("Zen" on phones, so the tabs fit) |
| Screen | Keep the screen awake, clock, weather, fade the date, time and weather, night mode, sleep overnight |
| Favorites | Export and Import ♥ Favorites, Hidden with 👎 |
| About | The tagline, why Pale Blue exists, why "Pale Blue" (Voyager 1's pale blue dot, with Carl Sagan's words in the serif), two pill links (Sagan's Pale Blue Dot at The Planetary Society, Voyager's photo at NASA), credits |

The heading, the tabs and Done stay put while a tab scrolls, and the panel keeps one height, so switching tabs doesn't make it jump. On the first visit Settings opens on Photos with the categories open, and Done reads Start.

## Small screens

The design points are an **iPad mini in landscape** (1133 × 744) and an **iPhone mini in portrait** (375 wide). On the iPad mini every settings tab fits without scrolling (About, which is reading, scrolls). On phones (640 px wide or less):
- a setting's name and its menu share one line, with the description in small text under the name;
- the rows of buttons (Transition, Filter, Clock, Weather) become one-line menus, kept in step with the buttons;
- the tabs take the width their names need, so all five fit (down to 320 px);
- category notes wrap under their names, and Done fills the width at the bottom.

On short screens (phones in landscape) the heading shrinks and the welcome line hides.

## Motion

- Drift toward a random point (wide photos pan across tall screens).
- Transitions with Web Animations: Cross-fade, Fade to Black, Slide, Push or Zoom; Zen mode always uses a 4-second cross-fade.
- Controls fade in and out over 0.4 s (0.25 s after a click on the photo); the credit over 1.2 s.

## Type and colour

- Titles: a serif (New York, Iowan Old Style, Palatino or Georgia). Everything else: the system font.
- White text with a soft dark shadow, over a dark gradient at the bottom of the screen.
- ♥ fills red; Edit list's ⊖ is red; the chosen option and main buttons are blue.

## Keeping the website and the Mac app alike

The two share this design: the same controls in the same places, the same Settings tabs, the same words. Where they differ, it's because of the platform. Change both together, and note any gap in the Parity section of `ROADMAP.md`.
