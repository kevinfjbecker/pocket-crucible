Status: ready-for-agent

# Pocket Crucible — Core Engine, CLI, and Document Rendering

## Problem Statement

Tabletop and solo RPG players and GMs frequently rely on random tables to generate NPCs, encounters, locations, and items, but existing tools either lock content behind proprietary formats, limit tables to flat single-roll text lists, or fail to connect related rolls together (for example, letting an NPC's rolled heritage determine which name table to roll on). Authors who want reusable, shareable, deterministic, and printable random artifacts have to wire ad-hoc scripts together for every system.

## Solution

Pocket Crucible is a pure TypeScript engine and thin CLI that lets end users load self-contained **Packs** of random **Tables**, chainable **Generators** (directed acyclic graphs), and **Document Templates**. A **Generator** takes validated JSON input and an optional **Seed**, executes connected **Tables** deterministically using a minimal declarative chaining syntax, and populates a top-level **Output Template** JSON. Downstream **Document Templates** then render that clean JSON into Markdown or standalone printable HTML/CSS cards and pages, with the core engine built free of Node or DOM dependencies so a future PWA can wrap it unchanged.

## User Stories

1. As a table author, I want to define a **Table** with a `dN` roll type (such as `d20`) and a dense array of entries, so that every outcome maps cleanly to an array slot.
2. As a table author, I want to define a **Table** with an `MdN` roll type (such as `2d6`) and a dense array of entries, so that bell-curve probability distributions work with zero custom range syntax.
3. As a table author, I want to define a **Table** with a `d66` roll type and a 36-element dense array, so that classic two-d6 grid tables are natively supported.
4. As a table author, I want to define a **Mash-up Table** with multiple independent sub-lists, so that one roll combines a result from each part.
5. As a table author, I want a **Mash-up Table** with named sub-lists to output a structured JSON object by default, so that downstream nodes can reference individual parts.
6. As a table author, I want a **Mash-up Table** with unnamed sub-lists to output a joined string with a configurable separator, so that quick phrase mash-ups require minimal boilerplate.
7. As a table author, I want **Table** entries to hold any JSON value (strings, numbers, objects, arrays), so that a single roll can carry multiple structured fields forward through a **Generator**.
8. As a table author, I want to define **Table Variants** keyed by an input value (with an optional default fallback), so that one **Table** (like a character name table) can adapt to an upstream roll (like heritage).
9. As a table author, I want to apply a **Roll Modifier** from an input value to shift a **Table**'s roll result (clamped to valid index bounds), so that factors like danger level or tier can bias outcomes safely without out-of-bounds errors.
10. As a table author, I want to declare input and output signatures on **Tables** and **Generators** using a compact JSON Schema subset, so that contracts are explicit, portable, and validated at runtime.
11. As a generator author, I want to wire **Tables** together into a **Generator** DAG with explicit JSON definitions, so that graph structure is readable, inspectable, and statically analyzable.
12. As a generator author, I want to bind upstream node output fields and **Generator** inputs into downstream **Table** inputs using declarative path references, string interpolation, and fallback defaults (`??`), so that tables chain cleanly without arbitrary scripting.
13. As a generator author, I want to configure a DAG node with a `count` (static number or expression) and an optional `unique` flag, so that I can generate arrays of results such as multiple distinct rumors or tavern patrons.
14. As a generator author, I want to define a top-level **Output Template** JSON shape populated from **Generator** inputs and node outputs, so that the **Generator** produces a clean, consumer-ready JSON contract.
15. As a pack author, I want to bundle **Tables**, **Generators**, and **Document Templates** into a single self-contained **Pack**, so that users can share and load a complete toolset cleanly.
16. As a pack author, I want a **Pack** manifest to support both inline definitions and relative JSON file references, so that I can maintain multi-file packs in Git and distribute single bundled `.pack.json` files for drag-and-drop loading.
17. As a user, I want **Pack** loading and validation to fail fast before rolling with clear, path-pinned errors for DAG cycles, missing **Table** references, mismatched `entries.length` for the roll type, invalid JSON Schema signatures, and invalid mini-language field paths, so that broken packs are caught immediately.
18. As a user, I want to pass an optional **Seed** when running a **Generator**, so that the exact same input and **Seed** always produce the exact same output.
19. As a user, I want runs without an explicit **Seed** to generate one automatically and echo it in the result envelope, so that any interesting result can be reproduced or shared later.
20. As a generator author or debugger, I want an optional `trace` in the run result envelope detailing each node's resolved inputs, selected **Table Variant**, dice roll values, **Roll Modifier**, and array index hit, so that I can inspect why a result occurred.
21. As a GM or solo player, I want to render a **Generator** run's clean `output` JSON through a Markdown **Document Template**, so that I can paste formatted notes directly into campaign journals or VTTs.
22. As a GM or solo player, I want to render a **Generator** run's clean `output` JSON through a `card` or `page` **Document Template** to produce standalone printable HTML with print CSS, so that I can print physical cards or sheets directly from a browser without heavy PDF tooling.
23. As a CLI user, I want to validate a **Pack**, run a **Generator** with JSON input and optional **Seed** / trace flags, and render output through a **Document Template** from the command line with meaningful exit codes and error output, so that I can integrate Pocket Crucible into local workflows and scripts.
24. As a future PWA developer, I want the core engine and document renderer to be pure TypeScript with zero Node or DOM dependencies, so that both CLI and browser PWA wrap the exact same runtime unchanged.

## Implementation Decisions

- **Pure TypeScript Core Architecture**: Build the core engine and document renderer as pure TypeScript with zero Node or DOM dependencies (targeting `tsc`, `pnpm`, and `vitest`). Keep the CLI as a thin shell responsible only for filesystem loading, CLI argument parsing, stdout/stderr formatting, and exit codes.
- **Strict Evaluation vs. Rendering Boundary**: Evaluation strictly stops at producing the `{ output, seed, trace? }` envelope, where `output` matches the **Generator**'s **Output Template**. Rendering is a separate downstream layer that consumes only the clean `output` JSON and a **Document Template**.
- **Table Indexing Strategy (Dense Arrays Only)**:
  - `dN`: roll uniformly in `1..N`, index `roll - 1`, require `entries.length === N`.
  - `MdN`: sum `M` rolls of `1..N`, index `roll - M`, require `entries.length === M * N - M + 1`.
  - `d66`: roll tens `1..6` and ones `1..6`, index `(tens - 1) * 6 + (ones - 1)`, require `entries.length === 36`.
  - No sparse `{ min, max }` range objects in v1; authors repeat entries in adjacent slots for ranges.
- **Configurable Tables**:
  - Default shape is a single dense array of arbitrary JSON values.
  - Optional **Table Variant** dispatch selects which dense entry array to roll from a keyed map using an input field, with an optional `default` key. Every variant array is validated against the roll type's required length.
  - Optional **Roll Modifier** shifts the computed roll/index by a numeric input value and clamps to valid array bounds.
- **Mash-up Tables**:
  - Roll independently across each sub-list.
  - Named sub-lists produce a structured JSON object keyed by sub-list name (with optional format override).
  - Unnamed sub-lists produce a joined string using an optional separator (defaulting to a single space).
- **Mini Language (Declarative Chaining Only)**:
  - Scoped strictly to binding upstream outputs and **Generator** inputs into downstream **Table** inputs, node `count` expressions, and **Output Template** fields.
  - Supports path references (`input.tier`, `npc.heritage`), string interpolation (`"{adj} {noun}"`), and fallback defaults (`a ?? "default"`).
  - No loops, arbitrary functions, complex branching, or Turing-complete scripting.
- **Generator DAG Execution**:
  - Explicit JSON graph definition with node IDs, referenced **Table** IDs, input bindings, optional `count` (number or mini-language expression), and optional `unique` flag (roll without replacement when feasible; fail clearly if requested unique count exceeds available outcomes).
  - Topological execution order with cycle detection at validation time.
- **Runtime I/O Signatures**:
  - Compact JSON Schema subset embedded directly on **Tables** and **Generators** for runtime validation of inputs and outputs in both CLI and future PWA.
- **Pack Format**:
  - Single canonical manifest JSON schema containing **Tables**, **Generators**, and **Document Templates**.
  - Entries may be inline objects or relative file paths resolved by the loader layer (keeping the pure core validator working on resolved in-memory **Pack** objects).
  - **Packs** are strictly self-contained in v1 (no cross-pack references or dependency resolution).
- **Deterministic PRNG & Result Envelope**:
  - Optional **Seed** passed to every **Generator** run; when omitted, a seed is generated and returned.
  - Result envelope shape: `{ output, seed, trace? }`. `trace` is omitted unless requested and records per-node resolved inputs, selected **Table Variant**, raw dice rolls, applied **Roll Modifier**, and resulting array index.
- **Static Validation (Fail Fast)**:
  - Reject DAG cycles, missing **Table** references, mismatched `entries.length` for roll types (including inside **Table Variants**), malformed JSON Schema signatures, invalid mini-language syntax, and unresolvable mini-language field paths against declared upstream I/O signatures before any rolls execute.
- **Document Rendering**:
  - Lightweight placeholder templating (`{{path}}`) for rendering clean `output` JSON.
  - `markdown` templates output plain `.md` text.
  - `card` and `page` templates output standalone HTML with embedded print CSS (sized appropriately for card / A4 / Letter printing). No headless browser or PDF generation dependency in v1.
- **CLI Interface**:
  - Thin commands covering validating a **Pack**, running a **Generator** (JSON input, optional **Seed**, optional trace flag), and rendering through a **Document Template** (directory or single `.pack.json` input).

## Testing Decisions

- Tests verify external behavior only through public boundaries, with no assertions on internal helpers, PRNG internals, or AST layouts.
- **Primary Seam — Core Engine (`validatePack`, `runGenerator`)**:
  - Comprehensive tests covering static validation error cases (cycles, missing refs, array length mismatches across `dN`/`MdN`/`d66`/variants, invalid mini-language paths, input schema violations).
  - Roll/index correctness for `dN`, `MdN`, `d66`, and **Mash-up Tables** (named object vs. unnamed joined string).
  - **Table Variant** dispatch (including fallback `default`) and **Roll Modifier** clamping at lower and upper bounds.
  - Node cardinality (`count` static and dynamic, `unique` without replacement and error when exceeding outcome space).
  - Mini-language chaining (e.g., NPC heritage flowing into name **Table Variant**), string interpolation, and `??` fallbacks.
  - Deterministic **Seed** reproducibility (same seed + input produces deep-equal output; different seeds diverge across trials) and optional `trace` completeness.
  - Zero mocks required; tests run fast in `vitest`.
- **Secondary Seam — Document Renderer (`renderDocument`)**:
  - Tests asserting rendered Markdown and standalone HTML/CSS output for `markdown`, `card`, and `page` **Document Templates** against sample `output` JSON, including missing/nested placeholder handling and print CSS inclusion.
- **Tertiary Seam — CLI (thin end-to-end smoke)**:
  - Smoke tests running the CLI against a fixture **Pack** (both multi-file directory and single bundled `.pack.json`), verifying stdout JSON/Markdown/HTML, stderr diagnostics, and non-zero exit codes on invalid **Packs** or inputs.
- **Prior Art**: Greenfield repository — this establishes the initial test suite and conventions.

## Out of Scope

- Browser PWA UI, offline caching, and drag-and-drop interface (future phase wrapping this core).
- Cross-**Pack** references, imports, registries, or versioning/dependency resolution.
- Sparse `{ min, max }` range tables or weighted probability entries (use dense arrays in v1).
- Loops, user-defined functions, conditionals, or Turing-complete scripting inside the mini language.
- Headless browser or native PDF generation (users print standalone HTML/CSS via the browser).
- Pack bundling CLI subcommand (can be added later once the directory and single-file schemas are proven in use).
- Interactive single-node re-rolling UI (though the `trace` envelope keeps the door open for it).

## Further Notes

- Repository domain vocabulary is maintained in `GLOSSARY.md`.
- Once implementation begins, two architectural decisions are strong candidates to record under `docs/adr/`: dense arrays for table indexing, and restricting the mini language to declarative chaining.
