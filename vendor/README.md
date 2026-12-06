# Vendor files (motion only)

Served from this folder so the page makes no third-party requests. They load only
when the visitor does not prefer reduced motion, after the page already works.

| File | Package | Version | Licence |
|---|---|---|---|
| gsap.min.js, ScrollTrigger.min.js, DrawSVGPlugin.min.js | [gsap](https://www.npmjs.com/package/gsap) | 3.15.1 | GSAP Standard "no charge" licence, https://gsap.com/standard-license (all plugins free since 3.13) |

Copied unchanged from the package's `dist/` folder (npm registry, 2026-12-05).
To update: download the new package, copy the same files, run the tests.

v2 removed Lenis (smooth scrolling) and SplitText: the page now uses native scrolling,
and no text is split for decoration.

The font is in `assets/fonts/`: DM Sans variable, latin subset, from
[@fontsource-variable/dm-sans](https://www.npmjs.com/package/@fontsource-variable/dm-sans) 5.3.0,
SIL Open Font License 1.1 (see `assets/fonts/LICENSE-OFL.txt`).
