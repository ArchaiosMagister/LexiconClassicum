# Contextual expansion and citation coverage — experimental (2026-12-11)

Start: `32ad244750a5bf970ccb144bb37ef212a8e67b2a`. No release, host change, dictionary modification or automatic teacher confirmation.

## Frozen contextual evidence

Two corpora were committed before changing the rules:
- `experimental/lexicon/context-third-corpus.json`: 18 excerpts of Tacitus and Demosthenes; exact source locations and pinned XML.
- `experimental/lexicon/context-contrast-corpus.json`: 30 constructed contrasts; not presented as classical attestations.

Measured with verified native Collatinus and recovered Eulexis, not synthetic tags. Full before/after counts: [context expansion audit](audits/context-expansion-20261211.json). The original expectations were not changed. The new rules are advisory and opt-in (`extended:true, discontinuous:true` and, for full-form Greek elision queries in document review, `elision:true`).

| Corpus | Before | After | Controls abstained | Control hints | Control unavailable |
|---|---:|---:|---:|---:|---:|
| Original | 91/91 | 91/91 | 4 | 0 | 0 |
| Challenge | 94/107 | 96/107 | 5 | 3 | 0 |
| Tacitus/Demosthenes | 8/26 | 21/26 | 4 | 0 | 1 |
| Constructed contrast | 0/21 | 20/21 | 11 | 0 | 0 |

Elided prepositions retain the exact original anchor, separate full-form query, source reading and canonical identity. A full-form reading is not a direct reading of the elided surface. The bounded profile checks Greek aspiration and following vowels, not every dialectal or editorial spelling. An unavailable control does not count as a successful abstention. Previous gold expectations that require the adjacent-preposition rule remain unchanged rather than being credited for a different elision rule.

Latin discontinuous nominal relations use a verified intervening adverb, nominal genitive, personal finite verb, explicitly documented particle or case-compatible preposition; the only additional two-adverb sequence is explicitly bounded. These are formal compatibilities, not syntactic dependencies. The competing nominal-neighbour warning and new discontinuous-attachment warning are preserved. Three equivocal hints in the second corpus remain: *turba mea*, *contra hoc*, and διὰ χρόνου. No suppression or retagging solely to improve scores. Next: independently annotated contrasts for competing attachment, delayed heads and dialectal elision; no arbitrary span widening.

## Incomplete citation coverage

The [native coverage audit](audits/citation-coverage-20261211.json) runs the existing school citation generator over all 81,981 original Collatinus identities and inspects all 98,518 direct Eulexis identities plus 19,554 separately represented decompositions. Exact IDs, model fingerprints, original tags and source revision are preserved; the Greek decompositions do not enter the direct lemma inventory. No correction writes.

Latin: 79,512 format candidates; 2,469 incomplete; zero engine unavailable in the run. Reasons: 2,207 incomplete full verbal formats with usable short form; 2 incomplete short formats; 111 third-declension formats; 145 gender-format cases; 4 genitive-format cases. These are review groups, not counts of lexicographic mistakes. Example: *abhorreo, abhorrui* lacks a supplied supine in the current school format, which does not establish that one should be invented. Adjectives with restricted genders, indeclinables and defective verbs must be handled distinctly.

Greek direct: 20,988 identities with verbal evidence; 230 cover six native slots; 12,955 have no first-person indicative principal-part slot under the current strict definition. 64,755 identities have non-verbal nominative-number evidence; 27,464 lack any genitive evidence. These sets may overlap; nouns and adjectives are not distinguished by inferred endings. Number-gap counts include duals and do not imply that a school singular citation is incomplete. No-readings IDs: 178. The separate compound identities are not promoted to full headwords.

Next audit step: stratify Latin complete/incomplete results by exact native form evidence and actual school conventions (especially genuine absent supine, defectives, third-declension gender, restricted adjectives). Greek: prioritize common direct identities with actual gaps in the requested citation mode and distinguish absence of first-person attestation from absence of a paradigm. Cross-check source-backed Gaffiot/Bailly and Morpheus evidence in separate namespaces; do not copy private dictionaries, merge homographs, infer unattested parts or auto-confirm. No change to the 416 required rows.

Qualification: context and citation runs [48828970681](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48828970681); unit checks [48828970654](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48828970654); existing contextual browser panel regression [48828201651](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48828201651) on Chromium and WebKit. New elision/gap behavior has targeted unit tests and real corpus qualification; a dedicated browser persistence exercise for elision remains to be added.
