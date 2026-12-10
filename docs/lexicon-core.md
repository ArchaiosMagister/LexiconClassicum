# Lexicon Core 0.1.0 — proposed public contract v1

The same-origin versioned core is a portable module with no runtime CDN or app-to-app requests. Copy the packaged directory named lexicon-core into each application's own static assets. It uses separate workers, lazy initialization and separate storage namespaces by directory path, preserving MagisterGaffiot's existing root databases. The pinned original Collatinus shim is verified before a single runtime substitution of its IndexedDB name; source remains in vendor and the GPL/attribution stays with it. No calls to the Examinator app. No private corpus or Eulexis data in the code package. Each application installs its own data explicitly, and its own service worker must precache the package shell files (not the 11 MB Collatinus resources, which are verified/cached by the engine).

Import createLexiconCore from './lexicon-core/lexicon-core.mjs'. Methods:
- status(language): morphology and dictionary installation status separately.
- installMorphology('la'): prepare and cache same-origin pinned Collatinus; 'grc' requires {file: local Eulexis JSON}.
- installDictionary(language,{file}): verified local Gaffiot/Bailly; explicit download:true for Gaffiot only.
- analyze(word,{language:'la'|'grc',notation:'unicode'|'beta-code',resolveDictionary:false}): morphology independently of dictionaries; all candidates and readings, source identity, raw Spanish and structured English machine fields, ambiguity and selected:null. 'unavailable' differs from 'not-found'. Optional dictionary lookup does not select or rewrite a homograph.
- analyzeMany(words,options): up to 500 words, deduplicated and ordered, worker batches of 64; same response shape for each word.
- lookup(query,{language}): installed dictionary candidates.
- entry(ordinal,{language,meanings:false}): source-backed original and existing teacher format, candidates explicitly marked; Gaffiot French candidates optional, Bailly semantic gloss extraction still pending. Greek remains nonitalic. No generated principal part is automatically certified.
- close(): terminate workers and reject subsequent operations.

Compound handling: if Eulexis supplies a full lemma, retain it. If it supplies a decomposition, lemma stays null and the preverbs/base are preserved. Optional Bailly lookup tries bounded elision/assimilation candidates, never presents an unattested reconstructed lemma. Multiple matches are retained; identities across engines and dictionaries are not presumed equal. Beta Code must be requested explicitly. Grammar labels that cannot be parsed remain in raw, not invented.

The format is experimental and versioned; no other repository modified. Next: package qualification, pilot application integration and broader morphological/lexicographic audit.

## Portable build and pilot
Run node scripts/package-core.mjs build/lexicon-core. Copy the complete resulting folder named lexicon-core to each app's own static files. The explicit allowlist contains workers, verified Collatinus resources, Eulexis code, attribution and optional local acquisition scripts; no dictionaries, PDF, fonts, Eulexis data, private files or application UI. core-assets.json records SHA-256 per file and the exact relative shell paths for the host service worker. Precache those paths under ./lexicon-core/; leave heavy Collatinus assets to the engine installer. Do not copy the core into a shared origin-wide directory; keep each app's own path. Package build fails if the destination exists rather than silently mixing versions. The browser test uses a minimal independent PWA, two separate paths on one origin, real engines and pinned Gaffiot, no Bailly data. No app repository changes in this phase.
