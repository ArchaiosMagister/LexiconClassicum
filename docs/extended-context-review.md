# Extended contextual review (experimental, 2026-12-11)

The original fixed-preposition policy remains the default in
reviewGrammaticalContext. With extended:true the same verified occurrence
evidence supports 14 additional Latin and 11 Greek preposition profiles
(including multi-regime alternatives), adjacent Latin noun/adjective or
noun/participle compatibility, Greek article/nominal compatibility, and
adjacent Latin perfect participle + finite sum (either order). Restricted
source categories, single gender/number, original reading IDs and compatible
cases are required. No dependency or semantic-voice inference. A perfect
construction may instead be predicative; deponent semantics are not decided.
The Greek decoder does not encode noun/adjective categories, so the article
rule says nominal, not noun. No discontinuous rules, elision reconstruction
or cross-punctuation guesses. Multiple-regime hints include allowedCases;
they never select the case or translation.

document-review.mjs provides an opt-in common facade over the existing Latin
phraseology and Greek lexical pilot (including simple names). No duplicate
engine calls, no storage, no correction mutations, no production imports.
reviewAt returns original evidence, existing lexical context and positive
contextual hints. Existing phrase/name teacher decisions and snapshots are
forwarded unchanged. Hints are advisory and not yet persistable as confirmed
contextual decisions. All results remain selected:null until a future
explicit, occurrence-scoped teacher decision interface.

The added unit tests use constructed engine-shaped rows, not claimed native
source observations. Real classical passages and native-engine evaluation
are a separate qualification gate. No production release or integration
into another repository.

## Native-source follow-up

Initial real run (c10993e, 48821816847) covered 78/91 positive targets and all 4 controls. The 13 uncovered targets revealed a source POS `rd` for post, Latin noun readings without gender, Greek grouped gender tags and active-tagged perfect participles of deponents. The follow-up accepts only the observed post `rd` case, intersects explicit Greek gender alternatives without selecting one, and can inject native noun grammar (exact identity and fingerprint). Latin active-tagged perfect participles require an original native deponent model. Original readings remain unchanged, and the optional grammar metadata must come from the verified native catalogue, not generated from spelling. Re-evaluation is required.
