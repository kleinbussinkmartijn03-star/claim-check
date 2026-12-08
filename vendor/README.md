# Vendor files (motion only)

Served from this folder so the page makes no third-party requests. They load only
when the visitor does not prefer reduced motion, after the page already works.

| File | Package | Version | Licence |
|---|---|---|---|
| gsap.min.js, ScrollTrigger.min.js, DrawSVGPlugin.min.js | [gsap](https://www.npmjs.com/package/gsap) | 3.15.1 | GSAP Standard "no charge" licence, https://gsap.com/standard-license (all plugins free since 3.13) |
| motion.min.js (the package's dist/motion.js) | [motion](https://www.npmjs.com/package/motion) | 15.0.1 | MIT, see LICENSE-motion.md |
| ../assets/icons.svg (14 icons as one sprite) | [lucide-static](https://www.npmjs.com/package/lucide-static) | 1.88.0 | ISC, see LICENSE-lucide.txt |

GSAP and Motion are copied unchanged from each package's `dist/` folder (npm registry, 2026-12-05 and 2026-12-07). The Lucide icons are copied path for path into one sprite.
To update: download the new package, copy the same files, run the tests.

v2 removed Lenis (smooth scrolling) and SplitText: the page now uses native scrolling,
and no text is split for decoration.

The font is in `assets/fonts/`: Inter variable, latin subset, SIL Open Font License 1.1 (see `assets/fonts/LICENSE-OFL-Inter.txt`).
