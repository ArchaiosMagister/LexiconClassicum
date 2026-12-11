# Classical context and cross-source qualification — 2026-12-11

Experimental branch only. Starting revision: `2a8f2ae52983cade620684346a78423922ccebef`. No release, merge, changes to other repositories or the separate private Codex revision. The original source identities and teacher-confirmation contract are unchanged.

## Gaffiot cross-check

`experimental/lexicon/gaffiot-citation-cross-check.mjs` compares incomplete native citations with the pinned, unmodified 2016 dictionary. The qualification verifies the complete original bytes and 72,163 dictionary records, then examines all 2,469 incomplete Collatinus entries. The dictionary and native identities are distinct. Quantity/ligature spelling is distinguished from broader folded matches; the latter cannot support supplements. Explicit source forms, compatible native readings and bounded existing abbreviation rules are required. Proposals preserve ordinals and homographs; identical proposal text at the same ordinal is deduplicated without losing corroborating methods.

Verified result ([run 48833408616](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48833408616)): 40 proposals for 38 native identities, 22 with a unique dictionary match and 16 requiring a choice between dictionary identities. Seven supine and 33 gender proposals. There are 33 identities not covered by the preceding native diagnostic and five overlaps. Thus 116 of 2,469 have at least one proposal, and 2,353 still lack one. None are confirmed. Overlapping proposals are not combined or automatically adjudicated. Do not equate absence in a source with philological defectiveness.

The aggregate report is [gaffiot-cross-check-20261211.json](audits/gaffiot-cross-check-20261211.json). The branch qualification uses the pinned public original read-only, without publishing dictionary entries or derived dictionary content. Optional detailed review output belongs in a private local file, not the public repository. No verified private Bailly JSON or Morpheus package was available in this conversation: no new Greek cross-source qualification is claimed.

## Contextual evidence

Two corpora were fixed before recognition changes: 30 authentic, section-verified excerpts from Cicero, Xenophon and Pseudo-Apollodorus (71 positive targets, 5 negative controls), plus 19 constructed cases (11 positive targets, 8 negative controls). Authentic excerpts carry pinned Perseus references and attribution in the corpus itself. Exact duplicates and contained duplicate excerpts were excluded. No target was removed or rewritten after the baseline.

New bounded rules:
- Latin possessive adjectives with the original combined adjective-pronoun tag, restricted by lemma.
- Greek article with a bare intervening genitive and non-genitive external agreement.
- Greek article with an intervening genitive article-nominal pair, or Latin external agreement around a genitive noun-adjective pair. Every inner witness retains its exact reading and the shared genitive, gender and number. Confirmations detect incompatible inner reading identities.
- Latin prepositional government across one genitive noun only where competing governed-case readings do not prevent the hypothesis.
- Greek article separated by δέ or μέν only with nearby exact verbal evidence across no punctuation/protected span. The older bare three-word adversative control remains negative. The verbal evidence is a contextual witness, not proof of an article's grammatical function.

The qualified engine at `058badb2c019121a90c998b674fbbcdd0e073895` ([run 48833557121](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48833557121)) achieved 69/71 on the new classical corpus (baseline 56/71) and 10/11 on the constructed corpus (baseline 0/11). The six previous corpora retain 254/269. Total: 241 cases, 333/351 positive targets, 43 of 53 negative controls abstained, 9 advisory competing hypotheses, 1 unavailable. No automatic confirmation. See [context-classical-fourth-20261211.json](audits/context-classical-fourth-20261211.json). These are fixed-target coverage results, not estimates of general parsing accuracy.

Remaining new-corpus exceptions: Latin *Magno me metu* requires a safe pronoun-gap rule; Eulexis does not supply an accusative reading of τριήρεις in the tested identity, so do not fabricate one; *in regis domo* has competing native ablative readings of regis; περὶ ἀρίστου remains an advisory competing-governed-head hypothesis. Do not silence negative controls by changing their annotations.

## Validation

- Original bytes Gaffiot/native qualification: run 48833408616, successful.
- Complete eight-corpus qualification: run 48833557121, successful.
- Chromium and WebKit: run 48833557299, both successful on the qualified engine revision.
- Later decision/panel hardening validates witness anchors and displays the contextual reading; new unit tests verify nested genitives, exact witness boundaries, stale anchors and possessive restrictions.
- 548/548 core tests, run [48834095642](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48834095642), revision `a6d576fdd7ad525f308dd50b703ecb12a162eaf4`. No dedicated new browser test for nested genitive persistence is claimed. Browser verification above applies to the earlier engine revision, not the later panel-label change.

## Next steps

1. Preserve all eight corpora and add a separate unseen classical sample. Investigate pronoun gaps, safe adnominal genitives and the unavailable Greek native readings without increasing false-positive confirmations.
2. Build or exercise a private, source-separated Bailly/Morpheus audit using the verified packages and exact identities; do not infer missing principal parts from an unverified spelling match.
3. Improve coverage of the remaining 2,353 incomplete Latin identities, prioritizing useful school vocabulary; compare explicit source gaps, variants and conflicts without assuming a missing supine is defective.
4. Continue experimental document-level UI/persistence checks including nested witnesses. Never publish or merge without explicit authorization.
