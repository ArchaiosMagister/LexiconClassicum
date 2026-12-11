# Latin genitive / finite-verb homograph bridge

Independent constructed corpus frozen at f550ab42d9a0d784a4a9367366ce195aa7232260: 18 fixtures, ten intended positives and eight controls, before changing this rule. The original unresolved real target is `in regis domo manet` in context-embedded-corpus. No source entry or grammatical tag is changed.

The separate bridge requires an original noun genitive singular (tag 4), an independently aligned native present indicative active second-person singular homograph (tag 122), no other categories in the intervening analysis, and no nominal reading compatible with the immediate preposition regime. The final noun must carry an allowed prepositional case. The actual original reading references, exact offsets and competing verbal reading are retained. The decision session checks the exact proof and binds the intervening genitive case to the occurrence, so incompatible confirmed relations cannot silently coexist. Punctuation, protected ranges and unsupported gaps block it. Explicit teacher confirmation remains mandatory.

Qualification: pending actual 17-corpus comparison and browser tests.

## Qualification

Baseline [48870184652](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48870184652): 1/10 intended targets, 8/8 controls abstained. New code [Check 48870388743](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48870388743) 611/611; [browser 48870388646](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48870388646) Chromium and WebKit pass. Actual 17-corpus run [48870388630](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48870388630): 465/481 targets, 106/117 controls; new corpus 6/10, 8/8 controls, 0 automatic confirmations. Original embedded:13 target uncovered.

[Structured qualification](audits/latin-genitive-homograph-20261211.json).
