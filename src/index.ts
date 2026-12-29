export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type RollType = `d${number}` | `${number}d${number}` | "d66";

export interface DnTable {
  id: string;
  type: RollType;
  entries: JsonValue[];
}

export interface MashupSubList {
  name?: string;
  type: RollType;
  entries: JsonValue[];
}

export interface MashupTable {
  id: string;
  type: "mashup";
  lists: MashupSubList[];
  separator?: string;
}

export type Table = DnTable | MashupTable;

export interface GeneratorNode {
  id: string;
  table: string;
}

export interface Generator {
  id: string;
  nodes: GeneratorNode[];
  output: JsonValue;
}

export interface Pack {
  tables: Table[];
  generators: Generator[];
}

export interface ValidationError {
  path: string;
  message: string;
}

export type ValidationResult =
  | { valid: true }
  | { valid: false; errors: ValidationError[] };

export interface RunOptions {
  seed?: string;
}

export interface RunResult {
  output: JsonValue;
  seed: string;
}

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createPrng(seed: string): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSeed(): string {
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
}

function cloneJsonValue(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(cloneJsonValue);
  }
  if (value !== null && typeof value === "object") {
    const copy: { [key: string]: JsonValue } = {};
    for (const [key, item] of Object.entries(value)) {
      copy[key] = cloneJsonValue(item);
    }
    return copy;
  }
  return value;
}

function resolveOutputTemplate(
  template: JsonValue,
  nodeResults: Record<string, JsonValue>
): JsonValue {
  if (typeof template === "string") {
    const exactMatch = /^\{([^}]+)\}$/.exec(template);
    if (exactMatch) {
      const key = exactMatch[1]!;
      if (Object.prototype.hasOwnProperty.call(nodeResults, key)) {
        return nodeResults[key]!;
      }
    }
    return template;
  }

  if (Array.isArray(template)) {
    return template.map((item) => resolveOutputTemplate(item, nodeResults));
  }

  if (template !== null && typeof template === "object") {
    const resolved: { [key: string]: JsonValue } = {};
    for (const [key, value] of Object.entries(template)) {
      resolved[key] = resolveOutputTemplate(value, nodeResults);
    }
    return resolved;
  }

  return template;
}

type ParsedRollType =
  | { kind: "d66"; expectedLength: 36 }
  | { kind: "dN"; sides: number; expectedLength: number }
  | { kind: "MdN"; count: number; sides: number; expectedLength: number };

function parseRollType(type: string): ParsedRollType | null {
  if (type === "d66") {
    return { kind: "d66", expectedLength: 36 };
  }

  const dnMatch = /^d([1-9]\d*)$/.exec(type);
  if (dnMatch) {
    const sides = Number(dnMatch[1]);
    return { kind: "dN", sides, expectedLength: sides };
  }

  const mdnMatch = /^([1-9]\d*)d([1-9]\d*)$/.exec(type);
  if (mdnMatch) {
    const count = Number(mdnMatch[1]);
    const sides = Number(mdnMatch[2]);
    return { kind: "MdN", count, sides, expectedLength: count * sides - count + 1 };
  }

  return null;
}

function rollIndex(parsed: ParsedRollType, nextRandom: () => number): number {
  if (parsed.kind === "d66") {
    const tens = Math.floor(nextRandom() * 6) + 1;
    const ones = Math.floor(nextRandom() * 6) + 1;
    return (tens - 1) * 6 + (ones - 1);
  }

  if (parsed.kind === "dN") {
    const roll = Math.floor(nextRandom() * parsed.sides) + 1;
    return roll - 1;
  }

  let sum = 0;
  for (let i = 0; i < parsed.count; i++) {
    sum += Math.floor(nextRandom() * parsed.sides) + 1;
  }
  return sum - parsed.count;
}

function validateRollEntries(
  tableId: string,
  type: string,
  entries: JsonValue[],
  basePath: string,
  errors: ValidationError[]
): void {
  const parsed = parseRollType(type);
  if (parsed === null) {
    errors.push({
      path: `${basePath}.type`,
      message: `Invalid roll type "${type}"`
    });
    return;
  }

  if (entries.length !== parsed.expectedLength) {
    errors.push({
      path: `${basePath}.entries`,
      message: `Table "${tableId}" (${type}) expected ${parsed.expectedLength} entries, got ${entries.length}`
    });
  }
}

export function validatePack(pack: Pack): ValidationResult {
  const errors: ValidationError[] = [];

  for (let i = 0; i < pack.tables.length; i++) {
    const table = pack.tables[i]!;
    if (table.type === "mashup") {
      if (table.lists.length === 0) {
        errors.push({
          path: `tables[${i}].lists`,
          message: `Mash-up table "${table.id}" must contain at least one sub-list`
        });
        continue;
      }

      const namedCount = table.lists.filter((list) => list.name !== undefined).length;
      if (namedCount > 0 && namedCount < table.lists.length) {
        errors.push({
          path: `tables[${i}].lists`,
          message: `Mash-up table "${table.id}" cannot mix named and unnamed sub-lists`
        });
      }

      const seenNames = new Set<string>();
      for (let j = 0; j < table.lists.length; j++) {
        const list = table.lists[j]!;
        if (list.name !== undefined) {
          if (seenNames.has(list.name)) {
            errors.push({
              path: `tables[${i}].lists[${j}].name`,
              message: `Duplicate sub-list name "${list.name}" in mash-up table "${table.id}"`
            });
          } else {
            seenNames.add(list.name);
          }
        }
        validateRollEntries(
          `${table.id}.lists[${j}]`,
          list.type,
          list.entries,
          `tables[${i}].lists[${j}]`,
          errors
        );
      }
      continue;
    }

    validateRollEntries(table.id, table.type, table.entries, `tables[${i}]`, errors);
  }

  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

function rollTable(table: Table, nextRandom: () => number): JsonValue {
  if (table.type === "mashup") {
    const isNamed = table.lists.every((list) => list.name !== undefined);
    if (isNamed) {
      const result: { [key: string]: JsonValue } = {};
      for (const list of table.lists) {
        const parsed = parseRollType(list.type)!;
        const index = rollIndex(parsed, nextRandom);
        result[list.name!] = cloneJsonValue(list.entries[index]!);
      }
      return result;
    }

    const parts: string[] = [];
    for (const list of table.lists) {
      const parsed = parseRollType(list.type)!;
      const index = rollIndex(parsed, nextRandom);
      parts.push(String(list.entries[index]!));
    }
    return parts.join(table.separator ?? " ");
  }

  const parsed = parseRollType(table.type)!;
  const index = rollIndex(parsed, nextRandom);
  return cloneJsonValue(table.entries[index]!);
}

export function runGenerator(
  pack: Pack,
  generatorId: string,
  _input: Record<string, JsonValue> = {},
  options: RunOptions = {}
): RunResult {
  const validation = validatePack(pack);
  if (!validation.valid) {
    const details = validation.errors.map((e) => `${e.path}: ${e.message}`).join("; ");
    throw new Error(`Invalid pack: ${details}`);
  }

  const generator = pack.generators.find((g) => g.id === generatorId);
  if (!generator) {
    throw new Error(`Generator "${generatorId}" not found in pack`);
  }

  const seed = options.seed ?? generateSeed();
  const nextRandom = createPrng(seed);
  const nodeResults: Record<string, JsonValue> = {};

  for (const node of generator.nodes) {
    const table = pack.tables.find((t) => t.id === node.table);
    if (!table) {
      throw new Error(`Table "${node.table}" referenced by node "${node.id}" not found`);
    }
    nodeResults[node.id] = rollTable(table, nextRandom);
  }

  return {
    output: resolveOutputTemplate(generator.output, nodeResults),
    seed
  };
}
