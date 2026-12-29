# 06: Document Renderer (`markdown`, `card`, `page`)

**What to build:** Implement the pure TypeScript downstream `renderDocument(template, output)` layer that renders clean `output` JSON from a **Generator** run into Markdown text or standalone printable HTML/CSS for `card` and `page` **Document Templates**.

**Blocked by:** 01 (Project scaffold & single-table seeded roll)

**Status:** ready-for-agent

- [ ] `renderDocument` has zero Node or DOM runtime dependencies and accepts only a **Document Template** and clean `output` JSON.
- [ ] `{{path}}` placeholders resolve nested fields cleanly, with predictable handling for missing values.
- [ ] `markdown` **Document Templates** produce formatted `.md` text output.
- [ ] `card` and `page` **Document Templates** produce standalone HTML documents with embedded print CSS sized for card and page printing (no headless browser or PDF dependency).
- [ ] Tests verify output formatting, nested/missing placeholder handling, and print CSS inclusion through `renderDocument`.
