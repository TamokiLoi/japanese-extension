# Kanji Map data attribution

The compact component and variant data in `kanji-map-components.json` is
derived from [KanjiVG](https://kanjivg.tagaini.net/), © 2009–2026 Ulrich Apel.
KanjiVG is licensed under the [Creative Commons Attribution-Share Alike 3.0
Unported license](https://creativecommons.org/licenses/by-sa/3.0/). The app
stores only KanjiVG component labels and grouping metadata, not its stroke SVGs.

This derived component data file is distributed under CC BY-SA 3.0. Its KanjiVG
source checkout revision is `70a0b7ae0c18ceb5cb358274b029cce0234a43bc`.

## Stroke order data

The five JSON files in `public/kanji-strokes/` contain stroke path data for all
2,381 Kanji in the app, grouped by JLPT level. The paths are extracted from the
corresponding SVG files in [KanjiVG's kanji directory at revision
`70a0b7ae0c18ceb5cb358274b029cce0234a43bc`](https://github.com/KanjiVG/kanjivg/tree/70a0b7ae0c18ceb5cb358274b029cce0234a43bc/kanji)
by Ulrich Apel. Path array order follows the numbered stroke IDs in the source.
The app loads a level file only when a user opens the writing panel and caches
that file for later offline use.

These extracted paths are adapted data and are distributed under the Creative
Commons Attribution-ShareAlike 3.0 Unported license (CC BY-SA 3.0), like their
source. See [the license deed](https://creativecommons.org/licenses/by-sa/3.0/).
