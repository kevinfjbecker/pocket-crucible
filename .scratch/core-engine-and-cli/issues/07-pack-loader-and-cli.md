# 07: Pack file loader & CLI

**What to build:** Add the filesystem **Pack** loader supporting both inline definitions and relative JSON file references (directory or single `.pack.json`), and build the thin CLI exposing **Pack** validation, **Generator** execution (JSON input, optional `--seed` and `--trace`), and **Document Template** rendering with clear stderr errors and exit codes.

**Blocked by:** 02 (MdN, d66, and Mash-up Table roll types), 05 (Node cardinality (`count`, `unique`) and run `trace`), 06 (Document Renderer (`markdown`, `card`, `page`))

**Status:** ready-for-agent

- [ ] **Pack** loader reads both a single self-contained `.pack.json` manifest and a directory manifest referencing relative JSON files for **Tables**, **Generators**, and **Document Templates**.
- [ ] CLI supports validating a **Pack**, exiting zero on valid packs and non-zero with path-pinned diagnostics on stderr for invalid packs.
- [ ] CLI supports running a **Generator** with JSON input, optional `--seed`, and optional `--trace`, printing the JSON result envelope to stdout.
- [ ] CLI supports rendering a **Generator** run through a named **Document Template** to stdout (`markdown`, `card`, or `page` output).
- [ ] End-to-end smoke tests run the CLI against fixture **Packs** (both multi-file directory and single bundled `.pack.json`) and verify stdout, stderr, and exit codes.
