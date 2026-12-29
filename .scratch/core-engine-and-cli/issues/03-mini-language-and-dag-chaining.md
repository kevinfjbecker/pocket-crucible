# 03: Mini language & multi-node DAG chaining

**What to build:** Support multi-node **Generator** DAGs executed in topological order with cycle and missing-reference detection, wired together using the declarative mini language (path references, string interpolation, and `??` fallback defaults) to feed **Generator** inputs and upstream node outputs into downstream nodes and the top-level **Output Template**.

**Blocked by:** 01 (Project scaffold & single-table seeded roll)

**Status:** ready-for-agent

- [ ] `validatePack` detects and rejects DAG cycles with a clear error message naming the cycle.
- [ ] `validatePack` rejects nodes referencing non-existent **Tables** or unknown upstream node IDs.
- [ ] Mini language supports path references (e.g. `input.tier`, `npc.heritage`), string interpolation (e.g. `"{adj} {noun}"`), and `??` fallback defaults.
- [ ] Mini language rejects unsupported syntax or invalid expressions during `validatePack` before any dice are rolled.
- [ ] `runGenerator` executes nodes in topological order and populates the top-level **Output Template** JSON from inputs and node outputs.
- [ ] Multi-node chaining tests verify deterministic execution and correct field propagation through `runGenerator`.
