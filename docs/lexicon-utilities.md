# Local search utilities and morphology audit

## greek-conversion
Antoine Boquet, MIT, version 1.0.0-rc.20, upstream https://github.com/defense-humanites/greek-conversion/tree/d17df68c2d995d9064b443320529a3deac10ad4e. The package digest is taken from the upstream package-lock.json at that revision. Installation is explicit, verifies SHA-512 before extraction, retains the original MIT license and generates per-file hashes. No runtime requests to npm, GitHub or CDN. Use node scripts/prepare-greek-conversion.mjs and node scripts/qualify-greek-conversion.mjs. The runtime adapter accepts an existing index and the installed converter. Auto mode preserves competing Beta Code / transliteration interpretations rather than guessing. The transliteration index is lazy and returns all matching ordinals. Display remains untouched. Not yet wired to PWA or tested with actual Bailly in this branch.

## libmorpheus
https://github.com/defense-humanites/libmorpheus/tree/9e36597af66192ef6de40c436eb243864ba78c52. Native 0.6.0, Node binding 0.4.0, data acquisition 0.3.0. Inherited engine MPL-2.0, public API and bindings AGPL-3.0-or-later; linguistic data have separate redistribution constraints (upstream stemlib-redistribution.md: review-required). Use as independent local audit CLI only, do not link into the published PWA, bundle data, or upload retained artifacts. CI acquisition is transient and uses upstream verified installer. Analysis returns candidates and ambiguities; no generated form is treated as dictionary authority. Perseids dataset for both languages. Alpheios generation is experimental and deferred. The real qualification script exercises 10 Greek and 10 Latin forms, including subjunctives and irregulars; only basic cases are hard assertions, other failures reported. No private Bailly data is passed to CI.

## Scope
No app integration, no release, no repo rename, no third-party engine/data in the public build. Use local prepared assets on future integration, with explicit provenance and license review. No copy of Bailly.app AGPL application code. 


### Numbered lemma identity
The observed native results for `sunt` and `fueramus` are `sum#1`, not `sum`. The qualification fixtures therefore require that exact lemma; do not strip homograph identifiers globally. The initial raw-label comparison found 10/10 Greek and 8/10 Latin matches, with both Latin differences explained by this identifier. No private Bailly data is sent to CI.
