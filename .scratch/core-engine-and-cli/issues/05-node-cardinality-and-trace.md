# 05: Node cardinality (`count`, `unique`) and run `trace`

**What to build:** Allow DAG nodes to roll multiple times via a static or expression-driven `count` with an optional `unique` flag (roll without replacement), and add the opt-in `trace` payload to the `{ output, seed, trace? }` envelope capturing per-node roll diagnostics.

**Blocked by:** 04 (Table Variants, Roll Modifiers, and JSON Schema I/O validation)

**Status:** ready-for-agent

- [ ] DAG nodes accept an optional `count` (static non-negative integer or mini-language expression) and return an array of results when `count` is specified.
- [ ] Setting `unique: true` rolls without replacement so all returned results from the node are distinct.
- [ ] Requesting `unique: true` with a `count` greater than the available outcome space fails clearly with an actionable error.
- [ ] `trace` is omitted from the result envelope by default and included only when requested.
- [ ] When enabled, `trace` records for each executed node: resolved inputs, selected **Table Variant** (if any), raw dice roll values, applied **Roll Modifier** (if any), and resulting array index.
- [ ] Tests verify deterministic `count` / `unique` behavior and `trace` completeness through `runGenerator`.
