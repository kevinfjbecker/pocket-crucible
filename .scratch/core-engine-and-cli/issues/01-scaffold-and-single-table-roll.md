# 01: Project scaffold & single-table seeded roll

**What to build:** Initialize the TypeScript (`tsc`), `pnpm`, and `vitest` workspace with a pure zero-dependency core library, and deliver the thinnest end-to-end slice: loading an in-memory **Pack** containing a `dN` **Table** with dense array entries and a single-node **Generator**, validating it, and running it with a deterministic **Seed** to return `{ output, seed }`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Project builds with TypeScript and runs unit/integration tests with `vitest` via `pnpm`.
- [ ] Core library has zero Node or DOM runtime dependencies.
- [ ] `validatePack` accepts valid `dN` **Tables** (arbitrary JSON values in a dense array) and rejects packs where `entries.length !== N` with a clear, path-pinned error.
- [ ] `runGenerator` rolls `1..N`, maps to `entries[roll - 1]`, and populates a single-node **Generator**'s **Output Template**.
- [ ] Passing the same **Seed** and input produces deep-equal `{ output, seed }` results across repeated runs.
- [ ] Omitting **Seed** generates one automatically and echoes it in the returned `{ output, seed }` envelope.
- [ ] Tests exercise `validatePack` and `runGenerator` only through their public interfaces.
