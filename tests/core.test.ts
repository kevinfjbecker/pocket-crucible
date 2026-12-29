import { describe, expect, it } from "vitest";
import { runGenerator, validatePack, type Pack } from "../src/index.js";

describe("validatePack", () => {
  it("accepts a valid pack with a dN table holding arbitrary JSON entries", () => {
    const pack: Pack = {
      tables: [
        {
          id: "loot",
          type: "d4",
          entries: [
            "Rusty dagger",
            12,
            { item: "Lantern", charges: 3 },
            ["Chalk", "Twine"]
          ]
        }
      ],
      generators: [
        {
          id: "quick-loot",
          nodes: [{ id: "found", table: "loot" }],
          output: { loot: "{found}" }
        }
      ]
    };

    expect(validatePack(pack)).toEqual({ valid: true });
  });

  it("rejects a dN table when entries.length does not match N with a path-pinned error", () => {
    const pack: Pack = {
      tables: [
        {
          id: "loot",
          type: "d4",
          entries: ["Coin", "Key", "Map"]
        }
      ],
      generators: []
    };

    const result = validatePack(pack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toEqual([
        {
          path: "tables[0].entries",
          message: expect.stringContaining("expected 4")
        }
      ]);
      expect(result.errors[0]?.message).toContain("got 3");
    }
  });
});

describe("runGenerator", () => {
  const lootEntries = [
    "Rusty dagger",
    { item: "Lantern", charges: 3 },
    42,
    ["Chalk", "Twine"],
    "Silver ring",
    null
  ];
  const lootPack: Pack = {
    tables: [
      {
        id: "loot",
        type: "d6",
        entries: lootEntries
      }
    ],
    generators: [
      {
        id: "quick-loot",
        nodes: [{ id: "found", table: "loot" }],
        output: { loot: "{found}", source: "chest" }
      }
    ]
  };

  it("returns deep-equal { output, seed } when given the same seed", () => {
    const first = runGenerator(lootPack, "quick-loot", {}, { seed: "table-42" });
    const second = runGenerator(lootPack, "quick-loot", {}, { seed: "table-42" });

    expect(first.seed).toBe("table-42");
    expect(second).toEqual(first);
    expect(first.output).toEqual({
      loot: expect.anything(),
      source: "chest"
    });
    expect(lootEntries).toContainEqual(
      (first.output as { loot: unknown }).loot
    );
  });

  it("generates and echoes a seed when omitted so the run can be reproduced", () => {
    const first = runGenerator(lootPack, "quick-loot", {});

    expect(typeof first.seed).toBe("string");
    expect(first.seed.length).toBeGreaterThan(0);

    const replayed = runGenerator(lootPack, "quick-loot", {}, { seed: first.seed });
    expect(replayed).toEqual(first);
  });

  it("reaches every entry of a dN table with no off-by-one errors across seeds", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const result = runGenerator(lootPack, "quick-loot", {}, { seed: `s-${i}` });
      seen.add(JSON.stringify((result.output as { loot: unknown }).loot));
    }

    const expected = new Set(lootEntries.map((entry) => JSON.stringify(entry)));
    expect(seen).toEqual(expected);
  });

  it("throws when runGenerator is given an invalid pack", () => {
    const badPack: Pack = {
      tables: [{ id: "loot", type: "d4", entries: ["Only one"] }],
      generators: [{ id: "quick-loot", nodes: [{ id: "found", table: "loot" }], output: "{found}" }]
    };

    expect(() => runGenerator(badPack, "quick-loot", {})).toThrow(/expected 4/i);
  });
});

describe("MdN tables", () => {
  const weatherEntries = [
    "2: Blizzard",
    "3: Sleet",
    "4: Heavy rain",
    "5: Rain",
    "6: Drizzle",
    "7: Overcast",
    "8: Partly cloudy",
    "9: Clear",
    "10: Sunny",
    "11: Heatwave",
    "12: Solar flare"
  ];

  it("validates entries.length === M * N - M + 1 and rejects mismatches", () => {
    const validPack: Pack = {
      tables: [{ id: "weather", type: "2d6", entries: weatherEntries }],
      generators: []
    };
    expect(validatePack(validPack)).toEqual({ valid: true });

    const invalidPack: Pack = {
      tables: [{ id: "weather", type: "2d6", entries: weatherEntries.slice(0, 10) }],
      generators: []
    };
    const result = validatePack(invalidPack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toEqual([
        {
          path: "tables[0].entries",
          message: expect.stringContaining("expected 11")
        }
      ]);
      expect(result.errors[0]?.message).toContain("got 10");
    }
  });

  it("rolls MdN deterministically and reaches every slot from roll - M", () => {
    const pack: Pack = {
      tables: [{ id: "weather", type: "2d6", entries: weatherEntries }],
      generators: [
        {
          id: "forecast",
          nodes: [{ id: "sky", table: "weather" }],
          output: "{sky}"
        }
      ]
    };

    const first = runGenerator(pack, "forecast", {}, { seed: "storm-7" });
    const second = runGenerator(pack, "forecast", {}, { seed: "storm-7" });
    expect(second).toEqual(first);

    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const result = runGenerator(pack, "forecast", {}, { seed: `mdn-${i}` });
      seen.add(result.output as string);
    }

    expect(seen).toEqual(new Set(weatherEntries));
  });
});

describe("d66 tables", () => {
  const gridEntries = Array.from({ length: 36 }, (_, idx) => {
    const tens = Math.floor(idx / 6) + 1;
    const ones = (idx % 6) + 1;
    return `${tens}${ones}`;
  });

  it("requires exactly 36 entries and rejects mismatches", () => {
    const validPack: Pack = {
      tables: [{ id: "rumors", type: "d66", entries: gridEntries }],
      generators: []
    };
    expect(validatePack(validPack)).toEqual({ valid: true });

    const invalidPack: Pack = {
      tables: [{ id: "rumors", type: "d66", entries: gridEntries.slice(0, 35) }],
      generators: []
    };
    const result = validatePack(invalidPack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toEqual([
        {
          path: "tables[0].entries",
          message: expect.stringContaining("expected 36")
        }
      ]);
      expect(result.errors[0]?.message).toContain("got 35");
    }
  });

  it("rolls d66 deterministically and reaches all 36 grid slots", () => {
    const pack: Pack = {
      tables: [{ id: "rumors", type: "d66", entries: gridEntries }],
      generators: [
        {
          id: "rumor",
          nodes: [{ id: "line", table: "rumors" }],
          output: "{line}"
        }
      ]
    };

    const first = runGenerator(pack, "rumor", {}, { seed: "tavern-9" });
    const second = runGenerator(pack, "rumor", {}, { seed: "tavern-9" });
    expect(second).toEqual(first);

    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const result = runGenerator(pack, "rumor", {}, { seed: `d66-${i}` });
      seen.add(result.output as string);
    }

    expect(seen).toEqual(new Set(gridEntries));
  });
});

describe("Mash-up Tables", () => {
  const adjectives = ["Golden", "Rusty", "Singing", "Silent"];
  const nouns = ["Anvil", "Griffin", "Lantern", "Crown"];

  it("rolls named sub-lists independently into a structured JSON object deterministically", () => {
    const pack: Pack = {
      tables: [
        {
          id: "tavern",
          type: "mashup",
          lists: [
            { name: "adjective", type: "d4", entries: adjectives },
            { name: "noun", type: "d4", entries: nouns }
          ]
        }
      ],
      generators: [
        {
          id: "place",
          nodes: [{ id: "tavern", table: "tavern" }],
          output: "{tavern}"
        }
      ]
    };

    expect(validatePack(pack)).toEqual({ valid: true });

    const first = runGenerator(pack, "place", {}, { seed: "inn-3" });
    const second = runGenerator(pack, "place", {}, { seed: "inn-3" });
    expect(second).toEqual(first);

    const out = first.output as { adjective: unknown; noun: unknown };
    expect(Object.keys(out).sort()).toEqual(["adjective", "noun"]);
    expect(adjectives).toContain(out.adjective);
    expect(nouns).toContain(out.noun);

    // Sub-lists roll independently: we should see pairs where adjective index !== noun index.
    let sawDifferentIndices = false;
    for (let i = 0; i < 30; i++) {
      const r = runGenerator(pack, "place", {}, { seed: `inn-${i}` }).output as {
        adjective: string;
        noun: string;
      };
      if (adjectives.indexOf(r.adjective) !== nouns.indexOf(r.noun)) {
        sawDifferentIndices = true;
        break;
      }
    }
    expect(sawDifferentIndices).toBe(true);
  });

  it("rolls unnamed sub-lists into a joined string with default space or configured separator", () => {
    const defaultSepPack: Pack = {
      tables: [
        {
          id: "phrase",
          type: "mashup",
          lists: [
            { type: "d4", entries: adjectives },
            { type: "d4", entries: nouns }
          ]
        }
      ],
      generators: [
        {
          id: "name",
          nodes: [{ id: "phrase", table: "phrase" }],
          output: "{phrase}"
        }
      ]
    };

    const customSepPack: Pack = {
      tables: [
        {
          id: "phrase",
          type: "mashup",
          separator: " - ",
          lists: [
            { type: "d4", entries: adjectives },
            { type: "d4", entries: nouns }
          ]
        }
      ],
      generators: defaultSepPack.generators
    };

    const r1 = runGenerator(defaultSepPack, "name", {}, { seed: "phrase-1" });
    const r2 = runGenerator(defaultSepPack, "name", {}, { seed: "phrase-1" });
    expect(r2).toEqual(r1);
    expect(typeof r1.output).toBe("string");
    const defaultParts = (r1.output as string).split(" ");
    expect(defaultParts).toHaveLength(2);
    expect(adjectives).toContain(defaultParts[0]);
    expect(nouns).toContain(defaultParts[1]);

    const rCustom = runGenerator(customSepPack, "name", {}, { seed: "phrase-1" });
    expect(rCustom.output).toBe(defaultParts.join(" - "));
  });

  it("validates sub-list roll types, entry counts, and naming consistency", () => {
    const badSubListsPack: Pack = {
      tables: [
        {
          id: "broken-mashup",
          type: "mashup",
          lists: [
            { name: "a", type: "2d6", entries: ["only", "two"] },
            { name: "b", type: "d66", entries: ["too-short"] },
            { type: "d4", entries: ["1", "2", "3", "4"] }
          ]
        }
      ],
      generators: []
    };

    const result = validatePack(badSubListsPack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toEqual(
        expect.arrayContaining([
          {
            path: "tables[0].lists[0].entries",
            message: expect.stringContaining("expected 11")
          },
          {
            path: "tables[0].lists[1].entries",
            message: expect.stringContaining("expected 36")
          },
          {
            path: "tables[0].lists",
            message: expect.stringMatching(/named.*unnamed|mixed/i)
          }
        ])
      );
    }

    const emptyPack: Pack = {
      tables: [{ id: "empty-mashup", type: "mashup", lists: [] }],
      generators: []
    };
    const emptyResult = validatePack(emptyPack);
    expect(emptyResult.valid).toBe(false);
    if (!emptyResult.valid) {
      expect(emptyResult.errors[0]?.path).toBe("tables[0].lists");
    }

    const dupNamePack: Pack = {
      tables: [
        {
          id: "dup-mashup",
          type: "mashup",
          lists: [
            { name: "part", type: "d2", entries: ["a", "b"] },
            { name: "part", type: "d2", entries: ["c", "d"] }
          ]
        }
      ],
      generators: []
    };
    const dupResult = validatePack(dupNamePack);
    expect(dupResult.valid).toBe(false);
    if (!dupResult.valid) {
      expect(dupResult.errors[0]?.path).toBe("tables[0].lists[1].name");
    }
  });
});

describe("DAG validation and mini language", () => {
  it("rejects nodes referencing non-existent tables and duplicate node IDs", () => {
    const pack: Pack = {
      tables: [{ id: "existing", type: "d2", entries: ["a", "b"] }],
      generators: [
        {
          id: "gen",
          nodes: [
            { id: "first", table: "missing-table" },
            { id: "first", table: "existing" }
          ],
          output: "{first}"
        }
      ]
    };

    const result = validatePack(pack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toEqual(
        expect.arrayContaining([
          {
            path: "generators[0].nodes[0].table",
            message: expect.stringContaining("missing-table")
          },
          {
            path: "generators[0].nodes[1].id",
            message: expect.stringContaining("first")
          }
        ])
      );
    }
  });

  it("rejects invalid or unsupported mini-language syntax before rolling", () => {
    const invalidPack: Pack = {
      tables: [{ id: "t", type: "d2", entries: ["a", "b"] }],
      generators: [
        {
          id: "bad-syntax",
          nodes: [
            {
              id: "n",
              table: "t",
              input: {
                unclosed: "{input.tier",
                empty: "{}",
                call: "{foo()}",
                arith: "{input.a + input.b}",
                danglingFallback: "{input.tier ??}"
              }
            }
          ],
          output: {
            stray: "value}",
            badFallback: "{n ?? \"unterminated}"
          }
        }
      ]
    };

    const result = validatePack(invalidPack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      const paths = result.errors.map((e) => e.path);
      expect(paths).toContain("generators[0].nodes[0].input.unclosed");
      expect(paths).toContain("generators[0].nodes[0].input.empty");
      expect(paths).toContain("generators[0].nodes[0].input.call");
      expect(paths).toContain("generators[0].nodes[0].input.arith");
      expect(paths).toContain("generators[0].nodes[0].input.danglingFallback");
      expect(paths).toContain("generators[0].output.stray");
      expect(paths).toContain("generators[0].output.badFallback");
    }
  });

  it("rejects unknown upstream node references in node inputs and output templates", () => {
    const pack: Pack = {
      tables: [{ id: "t", type: "d2", entries: ["a", "b"] }],
      generators: [
        {
          id: "gen",
          nodes: [
            {
              id: "first",
              table: "t",
              input: { from: "{ghost.heritage}" }
            }
          ],
          output: { title: "{phantom} {input.name ?? \"anon\"}" }
        }
      ]
    };

    const result = validatePack(pack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toEqual(
        expect.arrayContaining([
          {
            path: "generators[0].nodes[0].input.from",
            message: expect.stringContaining("ghost")
          },
          {
            path: "generators[0].output.title",
            message: expect.stringContaining("phantom")
          }
        ])
      );
    }
  });

  it("detects and rejects DAG cycles with a message naming the cycle", () => {
    const cyclePack: Pack = {
      tables: [{ id: "t", type: "d2", entries: ["a", "b"] }],
      generators: [
        {
          id: "cyclic",
          nodes: [
            { id: "alpha", table: "t", input: { prev: "{beta}" } },
            { id: "beta", table: "t", input: { prev: "{alpha}" } }
          ],
          output: "{alpha}"
        }
      ]
    };

    const result = validatePack(cyclePack);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      const cycleError = result.errors.find((e) => /cycle/i.test(e.message));
      expect(cycleError).toBeDefined();
      expect(cycleError?.message).toContain("alpha");
      expect(cycleError?.message).toContain("beta");
    }

    const selfCyclePack: Pack = {
      tables: [{ id: "t", type: "d2", entries: ["a", "b"] }],
      generators: [
        {
          id: "self",
          nodes: [{ id: "loop", table: "t", input: { self: "{loop}" } }],
          output: "{loop}"
        }
      ]
    };

    const selfResult = validatePack(selfCyclePack);
    expect(selfResult.valid).toBe(false);
    if (!selfResult.valid) {
      const selfError = selfResult.errors.find((e) => /cycle/i.test(e.message));
      expect(selfError).toBeDefined();
      expect(selfError?.message).toContain("loop");
    }
  });

  it("executes nodes in topological order and resolves paths, interpolation, and ?? fallbacks", () => {
    const pack: Pack = {
      tables: [
        {
          id: "heritages",
          type: "d4",
          entries: [
            { heritage: "Elf", title: null },
            { heritage: "Dwarf", title: "Stoneborn" },
            { heritage: "Halfling", title: null },
            { heritage: "Human", title: "Wanderer" }
          ]
        },
        {
          id: "adjectives",
          type: "d4",
          entries: ["Bold", "Quiet", "Clever", "Weary"]
        },
        {
          id: "roles",
          type: "d4",
          entries: ["Scout", "Smith", "Archivist", "Courier"]
        }
      ],
      generators: [
        {
          id: "npc-out-of-order",
          nodes: [
            { id: "role", table: "roles", input: { adj: "{adj}", heritage: "{npc.heritage}" } },
            {
              id: "adj",
              table: "adjectives",
              input: { heritage: "{npc.heritage}", tier: "{input.tier ?? \"common\"}" }
            },
            { id: "npc", table: "heritages" }
          ],
          output: {
            heritage: "{npc.heritage}",
            summary: "{adj} {role}",
            tier: "{input.tier ?? \"common\"}",
            title: "{npc.title ?? input.defaultTitle ?? \"Unknown\"}"
          }
        },
        {
          id: "npc-in-order",
          nodes: [
            { id: "npc", table: "heritages" },
            {
              id: "adj",
              table: "adjectives",
              input: { heritage: "{npc.heritage}", tier: "{input.tier ?? \"common\"}" }
            },
            { id: "role", table: "roles", input: { adj: "{adj}", heritage: "{npc.heritage}" } }
          ],
          output: {
            heritage: "{npc.heritage}",
            summary: "{adj} {role}",
            tier: "{input.tier ?? \"common\"}",
            title: "{npc.title ?? input.defaultTitle ?? \"Unknown\"}"
          }
        }
      ]
    };

    expect(validatePack(pack)).toEqual({ valid: true });

    const outOfOrder = runGenerator(
      pack,
      "npc-out-of-order",
      { defaultTitle: "Drifter" },
      { seed: "dag-12" }
    );
    const inOrder = runGenerator(
      pack,
      "npc-in-order",
      { defaultTitle: "Drifter" },
      { seed: "dag-12" }
    );

    // Same seed + topological dependency order produces identical output regardless of array order.
    expect(outOfOrder).toEqual(inOrder);

    const out = outOfOrder.output as {
      heritage: string;
      summary: string;
      tier: string;
      title: string;
    };
    expect(["Elf", "Dwarf", "Halfling", "Human"]).toContain(out.heritage);
    expect(out.summary).toMatch(/^(Bold|Quiet|Clever|Weary) (Scout|Smith|Archivist|Courier)$/);
    expect(out.tier).toBe("common");
    expect(["Stoneborn", "Wanderer", "Drifter"]).toContain(out.title);

    // When input.tier is provided, it overrides the ?? fallback default.
    const withTier = runGenerator(
      pack,
      "npc-out-of-order",
      { tier: "legendary" },
      { seed: "dag-12" }
    );
    expect((withTier.output as { tier: string }).tier).toBe("legendary");

    // Verify full ?? fallback chain reaches "Unknown" when npc.title and input.defaultTitle are absent.
    let sawUnknown = false;
    for (let i = 0; i < 30; i++) {
      const r = runGenerator(pack, "npc-out-of-order", {}, { seed: `fallback-${i}` })
        .output as { heritage: string; title: string };
      if (r.heritage === "Elf" || r.heritage === "Halfling") {
        expect(r.title).toBe("Unknown");
        sawUnknown = true;
        break;
      }
    }
    expect(sawUnknown).toBe(true);
  });
});
