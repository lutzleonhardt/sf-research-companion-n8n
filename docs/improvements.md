# Improvements register

- [ ] The repository has no README as an entry point for outside readers — from task 1, scope n8n-port · source: wrap-up
- [ ] The schema tests validate with Ajv, while n8n validates model output with its own conversion of the schema to zod; that n8n rejects an invalid result is read from its source, not tested — from task 2, scope n8n-port · source: wrap-up
- [ ] The export check does not cover node settings that the plan fixes, such as Retry On Fail and the model name; a missing Retry On Fail was found only by reading the export — from task 2, scope n8n-port · source: wrap-up
- [ ] The category list of the findings schema has no entry for characters, music or production history; every finding seen from the first real episode fell into `other` — from task 2, scope n8n-port · source: wrap-up
- [ ] Unverified whether the model's context holds the longest recent episode, about three times the usual 50,000 input tokens — from task 2, scope n8n-port · source: wrap-up
- [ ] The evidence check keeps the apostrophe `'` as part of a word and turns the typographic apostrophe `’` into a space, so a quote and a transcript that differ only in the kind of apostrophe do not match and the finding is dropped — from task 3, scope n8n-port · source: wrap-up
- [ ] A kept finding whose quote spans several cited segments gets an empty speaker even when all those segments name the same speaker; seen on one finding of the first real episode, where the speakers of the two segments were not compared — from task 3, scope n8n-port · source: wrap-up
- [ ] The export check reads node references only from the code of Code nodes; an expression in another pasted field, such as the user message of `Extract Findings`, names a node too and is not checked — from task 3, scope n8n-port · source: wrap-up
