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
  const lootPack: Pack = {
    tables: [
      {
        id: "loot",
        type: "d6",
        entries: [
          "Rusty dagger",
          { item: "Lantern", charges: 3 },
          42,
          ["Chalk", "Twine"],
          "Silver ring",
          null
        ]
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
    expect(lootPack.tables[0]?.entries).toContainEqual(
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

    const expected = new Set(
      lootPack.tables[0]?.entries.map((entry) => JSON.stringify(entry))
    );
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
