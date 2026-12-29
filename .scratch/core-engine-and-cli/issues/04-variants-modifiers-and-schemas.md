# 04: Table Variants, Roll Modifiers, and JSON Schema I/O validation

**What to build:** Add runtime validation for the compact JSON Schema subset on **Table** and **Generator** inputs and outputs, static validation of mini-language field paths against declared upstream output signatures, **Table Variant** dispatch (keyed dense arrays with optional `default`), and numeric **Roll Modifiers** (shifting rolls with bounds clamping).

**Blocked by:** 03 (Mini language & multi-node DAG chaining)

**Status:** ready-for-agent

- [ ] **Tables** and **Generators** can declare input and output signatures using a compact JSON Schema subset, validated at runtime by `validatePack` and `runGenerator`.
- [ ] `validatePack` statically rejects mini-language field paths that do not exist in the declared upstream input or **Table** output signature.
- [ ] **Table Variants** select the dense entry array matching the configured input field, falling back to an optional `default` key when no exact match exists, and failing clearly when neither matches.
- [ ] Every **Table Variant** array is validated against the **Table**'s required roll length.
- [ ] **Roll Modifiers** shift the computed roll/index by a numeric input value and clamp safely to valid lower and upper array bounds.
- [ ] End-to-end test covers the canonical chained scenario where an NPC's rolled heritage selects the variant used by a character name **Table**.
