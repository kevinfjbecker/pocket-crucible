# 02: MdN, d66, and Mash-up Table roll types

**What to build:** Extend **Table** rolling, dense-array indexing, and validation to support `MdN` (bell-curve sum), `d66` (36-slot grid), and **Mash-up Tables** (independent sub-list rolls returning either a structured object or a joined string).

**Blocked by:** 01 (Project scaffold & single-table seeded roll)

**Status:** ready-for-agent

- [ ] `MdN` **Tables** roll the sum of `M` dice in `1..N`, map to `entries[roll - M]`, and fail validation when `entries.length !== M * N - M + 1`.
- [ ] `d66` **Tables** roll tens `1..6` and ones `1..6`, map to `entries[(tens - 1) * 6 + (ones - 1)]`, and fail validation when `entries.length !== 36`.
- [ ] **Mash-up Tables** with named sub-lists roll each sub-list independently and return a structured JSON object keyed by sub-list name.
- [ ] **Mash-up Tables** with unnamed sub-lists roll each sub-list independently and return a joined string using a configurable separator (defaulting to a single space).
- [ ] Sub-lists inside a **Mash-up Table** are validated against their declared roll types.
- [ ] All roll types remain deterministic for a given **Seed** and are verified through `validatePack` and `runGenerator`.
