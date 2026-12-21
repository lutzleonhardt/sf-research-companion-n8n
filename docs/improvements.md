# Improvements register

- [ ] The repository has no README as an entry point for outside readers — from task 1, scope n8n-port · source: wrap-up
- [ ] The schema tests validate with Ajv, while n8n validates model output with its own conversion of the schema to zod; that n8n rejects an invalid result is read from its source, not tested — from task 2, scope n8n-port · source: wrap-up
- [ ] The export check does not cover node settings that the plan fixes, such as Retry On Fail and the model name; a missing Retry On Fail was found only by reading the export — from task 2, scope n8n-port · source: wrap-up
- [ ] The category list of the findings schema has no entry for characters, music or production history; every finding seen from the first real episode fell into `other` — from task 2, scope n8n-port · source: wrap-up
- [ ] Unverified whether the model's context holds the longest recent episode, about three times the usual 50,000 input tokens — from task 2, scope n8n-port · source: wrap-up
