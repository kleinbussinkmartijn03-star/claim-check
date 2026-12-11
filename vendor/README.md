# Vendor files (GSAP and icons)

Served from this folder so the page makes no third-party requests. They load only
when the visitor does not prefer reduced motion, after the page already works.

| File | Package | Version | Licence |
|---|---|---|---|
| gsap.min.js, ScrollTrigger.min.js, DrawSVGPlugin.min.js | [gsap](https://www.npmjs.com/package/gsap) | 3.15.1 | GSAP Standard "no charge" licence, https://gsap.com/standard-license (all plugins free since 3.13) |
| ../assets/icons.svg (14 icons as one sprite) | [lucide-static](https://www.npmjs.com/package/lucide-static) | 1.88.0 | ISC, see LICENSE-lucide.txt |

GSAP is copied unchanged from the package's `dist/` folder (npm registry, 2026-12-05). The Lucide icons are copied path for path into one sprite.
To update: download the new package, copy the same files, run the tests.

v2 removed Lenis (smooth scrolling) and SplitText: the page now uses native scrolling,
and no text is split for decoration. v17 removed Motion (motion.dev): it overlapped with GSAP.

The fonts are in `assets/fonts/`: Newsreader (opsz and wght axes, plus italic) and Source Sans 3 (wght), latin subset, from the Fontsource builds on jsDelivr, SIL Open Font License 1.1 (see `LICENSE-OFL-Newsreader.txt` and `LICENSE-OFL-SourceSans3.txt`).
