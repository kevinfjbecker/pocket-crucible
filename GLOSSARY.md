# Pocket Crucible

End-user loadable random tables and chainable DAG generators for tabletop and solo RPGs, producing structured JSON and printable artifacts.

## Language

**Table**:
A single rollable data source with a roll type and an indexed collection of entries.
_Avoid_: List, chart

**Table Variant**:
One of several keyed entry arrays inside a **Table**, selected at roll time from an input value.
_Avoid_: Sub-table, partition

**Roll Modifier**:
A numeric input that shifts a **Table**'s roll result, clamped to the table's valid index range.
_Avoid_: Bonus, offset

**Mash-up Table**:
A **Table** that rolls independently across multiple sub-lists and combines one result from each part into a single result.
_Avoid_: Compound table, multi-table

**Generator**:
A directed acyclic graph (DAG) that wires **Tables** together with typed input and output signatures to produce a structured result.
_Avoid_: Chain, pipeline, graph, script

**Pack**:
An end-user loadable bundle containing **Tables**, **Generators**, and **Document Templates**.
_Avoid_: Module, plugin, library, dataset

**Seed**:
A value that fixes the randomness of a **Generator** run so the same input and **Seed** always produce the same result.

**Output Template**:
The top-level JSON shape populated by a **Generator** run to produce its final structured output.

**Document Template**:
A downstream layout (such as a card, page, or markdown template) that renders a **Generator** run's structured output into a human-readable or printable artifact.
_Avoid_: View, theme, exporter
