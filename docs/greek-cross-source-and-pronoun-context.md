# Greek cross-source evidence, plural citations and contextual review

Date: 2026-12-11. Experimental branch only. No releases, merges, changes to other repositories or source dictionaries.

## Greek source comparison

`experimental/lexicon/greek-citation-cross-check.mjs` distinguishes the original Eulexis record, Bailly entry/notation and Morpheus generated groups. Source identities remain separate. Exact and relaxed spelling matches, explicit grammatical labels, original source spans, generated alternatives and unresolved readings remain distinguishable. An absent principal part is not proof of defectiveness. No inferred form becomes a certified native reading. No automatic selection, correction or dictionary write.

The real native-only qualification is recorded in [greek-cross-check-20261211.json](audits/greek-cross-check-20261211.json), [workflow 48837150074](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48837150074), code commit b77560c0687050a06b39a1a28eff2e39e60adfa5.

- The pinned curricular baseline contains 172 Greek rows. This restricted single-head review finds 167 rows with candidates (195 distinct candidate identities); four non-single-head rows and one unmatched row remain outside this audit. This is not a replacement for the broader curricular registry.
- Of 34 rows with verbal candidates, 33 have a native first-person present and 15 have a candidate with all six single-word principal parts. The exception to first-person present coverage is χρή (97011), an impersonal expression: a missing first-person slot is not a defect to repair.
- All 108 rows with nominal candidates have some matching singular/plural genitive; 107 have matching genitive evidence across every applicable candidate. Retain the distinct Ἄρχων/ἄρχων candidates (779, 11859).
- Full scoped audit: 85,742 original verbal/nominal identities among 98,518 direct Greek identities. Of 20,988 verbal identities, native recorded slot counts are 6,489 present, 3,595 future, 3,436 aorist, 925 active perfect, 946 middle/passive perfect and 997 passive aorist. The corresponding renderable single-word counts are 6,475, 3,592, 3,325, 895, 917 and 997. There are 230 identities with six native slots, 227 with all six single-word forms. Retain original non-single-word evidence, even where an abbreviated citation cannot display it.
- Bailly and Morpheus full private packages were not available during this qualification. Synthetic tests validate source separation, ambiguity and package pin enforcement, not the real corpus coverage of these sources.

Local execution with the exact pinned packages and pinned read-only GeneradorExamenes checkout:

```sh
node scripts/qualify-greek-cross-check.mjs \
  --host /ruta/GeneradorExamenes \
  --bailly /ruta/bailly-4.8.json \
  --morpheus /ruta/morpheus-alpheios-0.6.0.lcmorph \
  --scope required \
  --output /ruta/privada/revision-griego.jsonl
```

The output must be a new local file; never commit private dictionary or generated-package records. Use `--scope all` for the whole eligible native inventory. Alternatively supply the verified `--eulexis` file and an explicit `--required` export for the curricular audit. Explicit curricular identity-bearing rows need registry review; do not silently substitute spelling matches.

## Latin plural citations

[Plural adjective audit](audits/plural-adjective-review-20261211.json), [workflow 48836974740](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48836974740), code commit 81cc924e8d9b4f2238df6e3052787522bcc78c65.

The incomplete adjective review examines 88 deni-model identities and emits 82 proposals using the explicit source endings ae, a and exact original masculine/feminine plural nominative tags. Seven have explicit plural notation; 75 rely on the original plural tags for the number evidence. The proposed neuter is a notation expansion, not a native reading. Six other grammar patterns are excluded. Examples: bini, binae, bina; ceteri, ceterae, cetera; cuncti, cunctae, cuncta. The previous 116 proposed identities were disjoint verbal/nominal reviews. Therefore 198 of the original 2,469 incomplete Latin identities now have review proposals; 2,271 have none. No proposal is confirmed and the original formatter is unchanged.

## Contextual review

Two frozen corpora were added: 24 classical excerpts (Cicero, Xenophon and Pseudo-Apollodorus; 42 targets, one control), and 13 personal-pronoun cases (six targets, seven controls). The original eight corpora remain unchanged. Baseline and qualification: [context-pronoun-20261211.json](audits/context-pronoun-20261211.json).

The new restricted personal-pronoun rule recognizes adjective + original first/second-person personal pronoun + noun with a distinct accusative/dative witness and nearby finite verbal witness. It neither asserts unrestricted hyperbaton nor creates a morphological reading. The native ablative government of abs is also covered. Exact competing readings remain visible.

Across ten frozen corpora, 278 fixtures, 399 positive targets and 61 negative controls: baseline extended matches 368/399; qualified 376/399. The older fourth corpus rises to 70/71, new fifth corpus to 36/42, new personal-pronoun corpus to 6/6. All seven new personal-pronoun negative controls abstain. Overall 51 controls abstain, nine produce hints and one lacks available evidence. The previous eight corpora do not regress. These are fixture-level target coverage metrics, not general parsing accuracy.

Remaining contextual work: demonstrative modifiers, genitive/participle competition, Greek embedded prepositional modifiers and article + particle + modifier, especially hunc mihi timorem, reliqua coniuratorum manus, parva quadam declinatione, ὁ κατὰ θάλατταν σῖτος, τῷ δὲ ἄλλῳ ἔτει. Do not invent the accusative reading of τριήρεις under source identity 91725 when only nominative/vocative readings are available. Keep punctuation and original evidence constraints.

## Qualification and continuity

Final qualified implementation commit aa0f096a59481114fbc65204f2e383d5dcca5cf0.
- [Core workflow 48837303668](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48837303668): 558 tests, 558 passed.
- [Browser workflow 48837303688](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48837303688): WebKit and Chromium passed, including explicit confirmation/replacement/revocation, elision persistence, incompatible heads, nested-genitive and personal-pronoun evidence persistence, and mobile layout.
- Registry scope remains 181,448 direct native identities (81,981 Latin and 98,518 Greek plus 949 phrase/name identities). All 416 curricular rows remain unconfirmed.

Next: improve the still-unresolved contextual controls with independently frozen examples; run the actual private Bailly/Morpheus comparison locally; prioritize the remaining Latin citation gaps with explicit source support and distinguish documented defective or impersonal paradigms from missing evidence. Retain the manual confirmation boundary. Do not publish, merge, or modify other repositories or the Codex private 1.0.1 review.
