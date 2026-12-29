export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface DnTable {
  id: string;
  type: `d${number}`;
  entries: JsonValue[];
}

export type Table = DnTable;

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

function parseDnSides(type: string): number | null {
  const match = /^d([1-9]\d*)$/.exec(type);
  if (!match) return null;
  return Number(match[1]);
}

export function validatePack(pack: Pack): ValidationResult {
  const errors: ValidationError[] = [];

  for (let i = 0; i < pack.tables.length; i++) {
    const table = pack.tables[i]!;
    const sides = parseDnSides(table.type);
    if (sides === null) {
      errors.push({
        path: `tables[${i}].type`,
        message: `Invalid dN roll type "${table.type}"`
      });
      continue;
    }

    if (table.entries.length !== sides) {
      errors.push({
        path: `tables[${i}].entries`,
        message: `Table "${table.id}" (${table.type}) expected ${sides} entries, got ${table.entries.length}`
      });
    }
  }

  return errors.length === 0 ? { valid: true } : { valid: false, errors };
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
    const sides = parseDnSides(table.type)!;
    const roll = Math.floor(nextRandom() * sides) + 1;
    nodeResults[node.id] = cloneJsonValue(table.entries[roll - 1]!);
  }

  return {
    output: resolveOutputTemplate(generator.output, nodeResults),
    seed
  };
}
