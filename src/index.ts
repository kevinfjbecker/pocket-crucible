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
  input?: Record<string, JsonValue>;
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

type ExprTerm =
  | { kind: "path"; segments: string[] }
  | { kind: "literal"; value: JsonValue };

type TemplatePart =
  | { kind: "literal"; value: string }
  | { kind: "expr"; terms: ExprTerm[] };

function parseQuotedString(raw: string): { value: string } | { error: string } {
  const quote = raw[0]!;
  let value = "";
  let escaped = false;
  for (let i = 1; i < raw.length; i++) {
    const ch = raw[i]!;
    if (escaped) {
      value += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === quote) {
      if (i !== raw.length - 1) {
        return { error: `Unexpected trailing characters in expression ${raw}` };
      }
      return { value };
    }
    value += ch;
  }
  return { error: `Unterminated string literal ${raw}` };
}

function parseExprTerm(raw: string): ExprTerm | { error: string } {
  const term = raw.trim();
  if (term.length === 0) {
    return { error: "Empty expression term" };
  }

  if (term[0] === "\"" || term[0] === "'") {
    const parsed = parseQuotedString(term);
    if ("error" in parsed) return parsed;
    return { kind: "literal", value: parsed.value };
  }

  if (term === "true") return { kind: "literal", value: true };
  if (term === "false") return { kind: "literal", value: false };
  if (term === "null") return { kind: "literal", value: null };
  if (/^-?\d+(\.\d+)?$/.test(term)) {
    return { kind: "literal", value: Number(term) };
  }

  if (/^[A-Za-z_][A-Za-z0-9_]*(\.(?:[A-Za-z_][A-Za-z0-9_]*|\d+))*$/.test(term)) {
    return { kind: "path", segments: term.split(".") };
  }

  return { error: `Invalid expression "${term}"` };
}

function splitFallbackTerms(expr: string): string[] | { error: string } {
  const terms: string[] = [];
  let start = 0;
  let quote: string | null = null;
  let escaped = false;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]!;
    if (quote !== null) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === "\"" || ch === "'") {
      quote = ch;
      continue;
    }

    if (ch === "?" && expr[i + 1] === "?") {
      terms.push(expr.slice(start, i));
      i++;
      start = i + 1;
    }
  }

  if (quote !== null) {
    return { error: `Unterminated string literal in "${expr}"` };
  }

  terms.push(expr.slice(start));
  return terms;
}

function parseExpression(expr: string): ExprTerm[] | { error: string } {
  if (expr.trim().length === 0) {
    return { error: "Empty expression {}" };
  }

  const rawTerms = splitFallbackTerms(expr);
  if ("error" in rawTerms) return rawTerms;

  const terms: ExprTerm[] = [];
  for (const rawTerm of rawTerms) {
    const parsed = parseExprTerm(rawTerm);
    if ("error" in parsed) return parsed;
    terms.push(parsed);
  }
  return terms;
}

function parseTemplate(source: string): TemplatePart[] | { error: string } {
  const parts: TemplatePart[] = [];
  let literalStart = 0;
  let i = 0;

  while (i < source.length) {
    const ch = source[i]!;
    if (ch === "}") {
      return { error: `Unmatched "}" in "${source}"` };
    }

    if (ch === "{") {
      if (i > literalStart) {
        parts.push({ kind: "literal", value: source.slice(literalStart, i) });
      }

      let end = i + 1;
      let quote: string | null = null;
      let escaped = false;
      while (end < source.length) {
        const inner = source[end]!;
        if (quote !== null) {
          if (escaped) {
            escaped = false;
          } else if (inner === "\\") {
            escaped = true;
          } else if (inner === quote) {
            quote = null;
          }
        } else if (inner === "\"" || inner === "'") {
          quote = inner;
        } else if (inner === "{") {
          return { error: `Unexpected "{" inside expression in "${source}"` };
        } else if (inner === "}") {
          break;
        }
        end++;
      }

      if (quote !== null) {
        return { error: `Unterminated string literal in "${source}"` };
      }
      if (end >= source.length) {
        return { error: `Unclosed "{" in "${source}"` };
      }

      const expr = source.slice(i + 1, end);
      const terms = parseExpression(expr);
      if ("error" in terms) return terms;

      parts.push({ kind: "expr", terms });
      i = end + 1;
      literalStart = i;
      continue;
    }

    i++;
  }

  if (literalStart < source.length) {
    parts.push({ kind: "literal", value: source.slice(literalStart) });
  }

  return parts;
}

function validateTemplateValue(
  value: JsonValue,
  basePath: string,
  knownNodeIds: Set<string>,
  errors: ValidationError[],
  dependencies?: Set<string>
): void {
  if (typeof value === "string") {
    const parsed = parseTemplate(value);
    if ("error" in parsed) {
      errors.push({ path: basePath, message: parsed.error });
      return;
    }

    for (const part of parsed) {
      if (part.kind !== "expr") continue;
      for (const term of part.terms) {
        if (term.kind !== "path") continue;
        const root = term.segments[0]!;
        if (root === "input") continue;
        if (!knownNodeIds.has(root)) {
          errors.push({
            path: basePath,
            message: `Unknown upstream node reference "${root}"`
          });
        } else if (dependencies) {
          dependencies.add(root);
        }
      }
    }
    return;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      validateTemplateValue(value[i]!, `${basePath}[${i}]`, knownNodeIds, errors, dependencies);
    }
    return;
  }

  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      validateTemplateValue(item, `${basePath}.${key}`, knownNodeIds, errors, dependencies);
    }
  }
}

function collectDependencies(value: JsonValue, deps: Set<string>): void {
  if (typeof value === "string") {
    const parsed = parseTemplate(value);
    if ("error" in parsed) return;
    for (const part of parsed) {
      if (part.kind !== "expr") continue;
      for (const term of part.terms) {
        if (term.kind !== "path") continue;
        const root = term.segments[0]!;
        if (root !== "input") {
          deps.add(root);
        }
      }
    }
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) collectDependencies(item, deps);
    return;
  }

  if (value !== null && typeof value === "object") {
    for (const item of Object.values(value)) collectDependencies(item, deps);
  }
}

function topologicalSortNodes(
  nodes: GeneratorNode[]
): { order: GeneratorNode[] } | { cycle: string[] } {
  const byId = new Map<string, GeneratorNode>();
  const depsById = new Map<string, string[]>();

  for (const node of nodes) {
    if (!byId.has(node.id)) {
      byId.set(node.id, node);
    }
  }

  for (const node of nodes) {
    const deps = new Set<string>();
    if (node.input !== undefined) {
      collectDependencies(node.input, deps);
    }
    depsById.set(
      node.id,
      Array.from(deps).filter((dep) => byId.has(dep))
    );
  }

  const state = new Map<string, "visiting" | "visited">();
  const stack: string[] = [];
  const order: GeneratorNode[] = [];

  function visit(id: string): string[] | null {
    const current = state.get(id);
    if (current === "visited") return null;
    if (current === "visiting") {
      const start = stack.indexOf(id);
      return [...stack.slice(start), id];
    }

    state.set(id, "visiting");
    stack.push(id);
    for (const dep of depsById.get(id) ?? []) {
      const cycle = visit(dep);
      if (cycle) return cycle;
    }
    stack.pop();
    state.set(id, "visited");
    order.push(byId.get(id)!);
    return null;
  }

  for (const node of nodes) {
    const cycle = visit(node.id);
    if (cycle) return { cycle };
  }

  return { order };
}

function resolvePath(
  segments: string[],
  scope: { input: Record<string, JsonValue>; nodes: Record<string, JsonValue> }
): JsonValue | undefined {
  const root = segments[0]!;
  let current: JsonValue | undefined =
    root === "input"
      ? scope.input
      : Object.prototype.hasOwnProperty.call(scope.nodes, root)
        ? scope.nodes[root]
        : undefined;

  for (let i = 1; i < segments.length; i++) {
    if (current === undefined || current === null) {
      return undefined;
    }
    const seg = segments[i]!;
    if (Array.isArray(current)) {
      const idx = Number(seg);
      if (!Number.isInteger(idx) || idx < 0 || idx >= current.length) {
        return undefined;
      }
      current = current[idx];
      continue;
    }
    if (typeof current === "object") {
      if (!Object.prototype.hasOwnProperty.call(current, seg)) {
        return undefined;
      }
      current = current[seg];
      continue;
    }
    return undefined;
  }

  return current;
}

function evaluateExpr(
  terms: ExprTerm[],
  scope: { input: Record<string, JsonValue>; nodes: Record<string, JsonValue> }
): JsonValue {
  for (const term of terms) {
    const value =
      term.kind === "literal" ? term.value : resolvePath(term.segments, scope);
    if (value !== null && value !== undefined) {
      return cloneJsonValue(value);
    }
  }
  return null;
}

function resolveOutputTemplate(
  template: JsonValue,
  scope: { input: Record<string, JsonValue>; nodes: Record<string, JsonValue> }
): JsonValue {
  if (typeof template === "string") {
    const parsed = parseTemplate(template);
    if ("error" in parsed) {
      throw new Error(parsed.error);
    }
    if (parsed.length === 0) {
      return "";
    }
    if (parsed.length === 1 && parsed[0]!.kind === "expr") {
      return evaluateExpr(parsed[0]!.terms, scope);
    }
    let output = "";
    for (const part of parsed) {
      if (part.kind === "literal") {
        output += part.value;
      } else {
        const value = evaluateExpr(part.terms, scope);
        output += value === null ? "" : String(value);
      }
    }
    return output;
  }

  if (Array.isArray(template)) {
    return template.map((item) => resolveOutputTemplate(item, scope));
  }

  if (template !== null && typeof template === "object") {
    const resolved: { [key: string]: JsonValue } = {};
    for (const [key, value] of Object.entries(template)) {
      resolved[key] = resolveOutputTemplate(value, scope);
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
  const tableIds = new Set<string>();

  for (let i = 0; i < pack.tables.length; i++) {
    const table = pack.tables[i]!;
    tableIds.add(table.id);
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

  for (let i = 0; i < pack.generators.length; i++) {
    const generator = pack.generators[i]!;
    const knownNodeIds = new Set(generator.nodes.map((node) => node.id));
    const seenNodeIds = new Set<string>();

    for (let j = 0; j < generator.nodes.length; j++) {
      const node = generator.nodes[j]!;
      if (seenNodeIds.has(node.id)) {
        errors.push({
          path: `generators[${i}].nodes[${j}].id`,
          message: `Duplicate node ID "${node.id}" in generator "${generator.id}"`
        });
      } else {
        seenNodeIds.add(node.id);
      }

      if (!tableIds.has(node.table)) {
        errors.push({
          path: `generators[${i}].nodes[${j}].table`,
          message: `Node "${node.id}" references missing table "${node.table}"`
        });
      }

      if (node.input !== undefined) {
        validateTemplateValue(
          node.input,
          `generators[${i}].nodes[${j}].input`,
          knownNodeIds,
          errors
        );
      }
    }

    validateTemplateValue(
      generator.output,
      `generators[${i}].output`,
      knownNodeIds,
      errors
    );

    const sorted = topologicalSortNodes(generator.nodes);
    if ("cycle" in sorted) {
      errors.push({
        path: `generators[${i}].nodes`,
        message: `DAG cycle detected in generator "${generator.id}": ${sorted.cycle.join(" -> ")}`
      });
    }
  }

  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

function rollEntry(
  type: RollType,
  entries: JsonValue[],
  nextRandom: () => number
): JsonValue {
  const parsed = parseRollType(type)!;
  const index = rollIndex(parsed, nextRandom);
  return cloneJsonValue(entries[index]!);
}

function rollTable(table: Table, nextRandom: () => number): JsonValue {
  if (table.type === "mashup") {
    const isNamed = table.lists.every((list) => list.name !== undefined);
    if (isNamed) {
      const result: { [key: string]: JsonValue } = {};
      for (const list of table.lists) {
        result[list.name!] = rollEntry(list.type, list.entries, nextRandom);
      }
      return result;
    }

    const parts: string[] = [];
    for (const list of table.lists) {
      parts.push(String(rollEntry(list.type, list.entries, nextRandom)));
    }
    return parts.join(table.separator ?? " ");
  }

  return rollEntry(table.type, table.entries, nextRandom);
}

export function runGenerator(
  pack: Pack,
  generatorId: string,
  input: Record<string, JsonValue> = {},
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

  const sorted = topologicalSortNodes(generator.nodes);
  if ("cycle" in sorted) {
    throw new Error(
      `DAG cycle detected in generator "${generator.id}": ${sorted.cycle.join(" -> ")}`
    );
  }

  const seed = options.seed ?? generateSeed();
  const nextRandom = createPrng(seed);
  const scope: { input: Record<string, JsonValue>; nodes: Record<string, JsonValue> } = {
    input,
    nodes: {}
  };

  for (const node of sorted.order) {
    const table = pack.tables.find((t) => t.id === node.table);
    if (!table) {
      throw new Error(`Table "${node.table}" referenced by node "${node.id}" not found`);
    }
    if (node.input !== undefined) {
      resolveOutputTemplate(node.input, scope);
    }
    scope.nodes[node.id] = rollTable(table, nextRandom);
  }

  return {
    output: resolveOutputTemplate(generator.output, scope),
    seed
  };
}
