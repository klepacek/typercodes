import { createRng } from "../prng";
import { toPascal, toSnake } from "../vocab";
import type { ProceduralModule } from "../ast";
import {
  clampToTargetLines,
  makeCompoundIdent,
  mapType,
  pickArchetype,
  type Archetype,
  type ArchetypeResult,
} from "./shared";

const PYTHON_ARCHETYPES: Archetype[] = [
  {
    id: "async_worker",
    emit(mod, rng) {
      const entity = toPascal(mod.entityWords);
      const col = toSnake(mod.collectionWords);
      const fn = mod.functions[0]!;
      const numF = toSnake(fn.numericField.words);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# ${fn.comment}`);
      lines.push(`import asyncio`);
      lines.push("");
      lines.push(`async def process_${col}(${col}, concurrency=${rng.int(2, 8)}):`);
      lines.push(`    sem = asyncio.Semaphore(concurrency)`);
      lines.push(`    results = []`);
      lines.push("");
      lines.push(`    async def handle(item):`);
      lines.push(`        async with sem:`);
      lines.push(`            await asyncio.sleep(0.05)`);
      lines.push(`            if item.get("${numF}", 0) > ${fn.threshold}:`);
      lines.push(`                raise RuntimeError("${fn.errorMsg}")`);
      lines.push(`            return item`);
      lines.push("");
      lines.push(`    tasks = [asyncio.create_task(handle(x)) for x in ${col}]`);
      lines.push(`    for done in asyncio.as_completed(tasks):`);
      lines.push(`        results.append(await done)`);
      lines.push(`    return results  # ${entity}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "fastapi_route",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const slug = toSnake(mod.entityWords);
      const fn = mod.functions[0]!;
      const strF = toSnake(fn.stringField.words);
      const numF = toSnake(fn.numericField.words);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# endpoint for ${mod.pack.name} submission`);
      lines.push(`from fastapi import APIRouter, HTTPException`);
      lines.push(`from pydantic import BaseModel, Field`);
      lines.push("");
      lines.push(`router = APIRouter(prefix="/${slug}")`);
      lines.push("");
      lines.push(`class ${entity}Create(BaseModel):`);
      lines.push(`    ${strF}: str = Field(min_length=1, max_length=64)`);
      lines.push(`    ${numF}: ${mapType("python", fn.numericField.type)} = Field(ge=0)`);
      lines.push("");
      lines.push(`@router.post("/", status_code=201)`);
      lines.push(`async def create_${slug}(payload: ${entity}Create):`);
      lines.push(`    if payload.${numF} > ${fn.threshold}:`);
      lines.push(`        raise HTTPException(status_code=400, detail="${fn.errorMsg}")`);
      lines.push(`    return {"status": "${fn.statusOk}", "data": payload.model_dump()}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "stateful_class",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const boolF = toSnake(fn.boolField.words);
      const strF = toSnake(fn.stringField.words);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# ${mod.pack.comments[0]}`);
      lines.push(`class ${entity}Registry:`);
      lines.push(`    def __init__(self, limit=${fn.threshold}):`);
      lines.push(`        self._limit = limit`);
      lines.push(`        self._items = {}`);
      lines.push("");
      lines.push(`    @property`);
      lines.push(`    def is_full(self) -> bool:`);
      lines.push(`        return len(self._items) >= self._limit`);
      lines.push("");
      lines.push(`    def __len__(self) -> int:`);
      lines.push(`        return len(self._items)`);
      lines.push("");
      lines.push(`    def __repr__(self) -> str:`);
      lines.push(`        return f"${entity}Registry(size={len(self)}, limit={self._limit})"`);
      lines.push("");
      lines.push(`    def add(self, item: dict) -> bool:`);
      lines.push(`        if self.is_full or item.get("${boolF}"):`);
      lines.push(`            return False`);
      lines.push(`        self._items[item["${strF}"]] = item`);
      lines.push(`        return True`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "match_state_machine",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const s = mod.pack.statuses;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# legal transitions for ${mod.pack.name} lifecycle`);
      lines.push(`from enum import Enum`);
      lines.push("");
      lines.push(`class ${entity}Status(Enum):`);
      lines.push(`    ${s[0]!.toUpperCase()} = "${s[0]}"`);
      lines.push(`    ${s[1]!.toUpperCase()} = "${s[1]}"`);
      lines.push(`    ${s[2]!.toUpperCase()} = "${s[2]}"`);
      lines.push("");
      lines.push(`def next_status(current: ${entity}Status, event: str) -> ${entity}Status:`);
      lines.push(`    match (current, event):`);
      lines.push(`        case (${entity}Status.${s[0]!.toUpperCase()}, "advance"):`);
      lines.push(`            return ${entity}Status.${s[1]!.toUpperCase()}`);
      lines.push(`        case (${entity}Status.${s[1]!.toUpperCase()}, "finish"):`);
      lines.push(`            return ${entity}Status.${s[2]!.toUpperCase()}`);
      lines.push(`        case (_, "reset"):`);
      lines.push(`            return ${entity}Status.${s[0]!.toUpperCase()}`);
      lines.push(`        case _:`);
      lines.push(`            raise ValueError(f"invalid event {event!r} for {current.value}")`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "decorator_factory",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# retry decorator with exponential backoff`);
      lines.push(`import functools`);
      lines.push(`import time`);
      lines.push("");
      lines.push(`def retry(max_attempts=${rng.int(2, 5)}, delay=${rng.pick(["0.1", "0.25", "0.5"])}):`);
      lines.push(`    def decorator(func):`);
      lines.push(`        @functools.wraps(func)`);
      lines.push(`        def wrapper(*args, **kwargs):`);
      lines.push(`            wait = delay`);
      lines.push(`            for attempt in range(1, max_attempts + 1):`);
      lines.push(`                try:`);
      lines.push(`                    return func(*args, **kwargs)`);
      lines.push(`                except Exception:`);
      lines.push(`                    if attempt == max_attempts:`);
      lines.push(`                        raise`);
      lines.push(`                    time.sleep(wait)`);
      lines.push(`                    wait *= ${fn.multiplier}`);
      lines.push(`        return wrapper`);
      lines.push(`    return decorator`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "pytest_suite",
    emit(mod) {
      const slug = toSnake(mod.entityWords);
      const fn = mod.functions[0]!;
      const numF = toSnake(fn.numericField.words);
      const strF = toSnake(fn.stringField.words);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# parametrized tests for ${mod.pack.name} validator`);
      lines.push(`import pytest`);
      lines.push("");
      lines.push(`@pytest.fixture`);
      lines.push(`def sample_${slug}():`);
      lines.push(`    return {"${strF}": ${fn.stringField.sample}, "${numF}": 10}`);
      lines.push("");
      lines.push(`@pytest.mark.parametrize("limit,expected", [`);
      lines.push(`    (5, False),`);
      lines.push(`    (10, True),`);
      lines.push(`    (${fn.threshold}, True),`);
      lines.push(`])`);
      lines.push(`def test_${slug}_budget(sample_${slug}, limit, expected):`);
      lines.push(`    ok = sample_${slug}["${numF}"] <= limit`);
      lines.push(`    assert ok is expected`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "cli_argparse",
    emit(mod) {
      const slug = toSnake(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# command-line entrypoint for ${mod.pack.name} tool`);
      lines.push(`import argparse`);
      lines.push(`from pathlib import Path`);
      lines.push("");
      lines.push(`def main(argv=None) -> int:`);
      lines.push(`    parser = argparse.ArgumentParser(prog="${slug}")`);
      lines.push(`    parser.add_argument("input", type=Path)`);
      lines.push(`    parser.add_argument("--limit", type=int, default=${fn.threshold})`);
      lines.push(`    parser.add_argument("--verbose", action="store_true")`);
      lines.push(`    args = parser.parse_args(argv)`);
      lines.push("");
      lines.push(`    if not args.input.exists():`);
      lines.push(`        print(f"missing file: {args.input}")`);
      lines.push(`        return 1`);
      lines.push(`    lines = args.input.read_text().splitlines()[: args.limit]`);
      lines.push(`    print(f"loaded {len(lines)} lines (${fn.statusOk})")`);
      lines.push(`    return 0`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "graph_bfs",
    emit(mod) {
      const fn = mod.functions[0]!;
      const slug = toSnake(mod.entityWords);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# shortest path lookup across ${mod.pack.name} graph`);
      lines.push(`from collections import deque`);
      lines.push("");
      lines.push(`def find_${slug}_path(graph: dict, start: str, goal: str) -> list[str]:`);
      lines.push(`    queue = deque([(start, [start])])`);
      lines.push(`    visited = {start}`);
      lines.push("");
      lines.push(`    while queue:`);
      lines.push(`        node, path = queue.popleft()`);
      lines.push(`        if node == goal:`);
      lines.push(`            return path`);
      lines.push(`        if len(path) > ${fn.stepLimit * 3}:`);
      lines.push(`            continue`);
      lines.push(`        for neighbor in graph.get(node, []):`);
      lines.push(`            if neighbor not in visited:`);
      lines.push(`                visited.add(neighbor)`);
      lines.push(`                queue.append((neighbor, path + [neighbor]))`);
      lines.push(`    return []`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "context_manager",
    emit(mod) {
      const fn = mod.functions[0]!;
      const slug = toSnake(mod.entityWords);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# ${fn.comment}`);
      lines.push(`from contextlib import contextmanager`);
      lines.push(`import time`);
      lines.push("");
      lines.push(`@contextmanager`);
      lines.push(`def measure_${slug}(label: str = "${fn.statusOk}"):`);
      lines.push(`    started = time.perf_counter()`);
      lines.push(`    report = {"label": label, "ok": True}`);
      lines.push(`    try:`);
      lines.push(`        yield report`);
      lines.push(`    except Exception as exc:`);
      lines.push(`        report["ok"] = False`);
      lines.push(`        report["error"] = str(exc)`);
      lines.push(`        raise`);
      lines.push(`    finally:`);
      lines.push(`        ms = (time.perf_counter() - started) * 1000`);
      lines.push(`        report["elapsed_ms"] = round(ms, 2)`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "generator_pipeline",
    emit(mod) {
      const fn = mod.functions[0]!;
      const col = toSnake(mod.collectionWords);
      const numF = toSnake(fn.numericField.words);
      const boolF = toSnake(fn.boolField.words);
      const strF = toSnake(fn.stringField.words);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# streaming filter and counter summary`);
      lines.push(`from collections import Counter`);
      lines.push("");
      lines.push(`def iter_active(${col}, limit=${fn.threshold}):`);
      lines.push(`    for item in ${col}:`);
      lines.push(`        if not item.get("${boolF}") and item.get("${numF}", 0) <= limit:`);
      lines.push(`            yield item`);
      lines.push("");
      lines.push(`def summarize(${col}):`);
      lines.push(`    counts = Counter()`);
      lines.push(`    total = 0`);
      lines.push(`    for row in iter_active(${col}):`);
      lines.push(`        counts[row.get("${strF}", "${fn.statusFallback}")] += 1`);
      lines.push(`        total += row.get("${numF}", 0)`);
      lines.push(`    return {"total": total, "top": counts.most_common(3)}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "env_dataclass",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const prefix = mod.pack.prefixes[0]!.toUpperCase();
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# typed configuration loaded from environment`);
      lines.push(`from dataclasses import dataclass`);
      lines.push(`import os`);
      lines.push("");
      lines.push(`@dataclass(frozen=True)`);
      lines.push(`class ${entity}Config:`);
      lines.push(`    host: str`);
      lines.push(`    max_items: int`);
      lines.push(`    debug: bool`);
      lines.push("");
      lines.push(`    @classmethod`);
      lines.push(`    def from_env(cls) -> "${entity}Config":`);
      lines.push(`        return cls(`);
      lines.push(`            host=os.getenv("${prefix}_HOST", "127.0.0.1"),`);
      lines.push(`            max_items=int(os.getenv("${prefix}_LIMIT", "${fn.threshold}")),`);
      lines.push(`            debug=os.getenv("${prefix}_DEBUG", "0") == "1",`);
      lines.push(`        )`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "lru_cache",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# bounded LRU cache using OrderedDict`);
      lines.push(`from collections import OrderedDict`);
      lines.push("");
      lines.push(`class ${entity}Cache:`);
      lines.push(`    def __init__(self, capacity: int = ${fn.threshold}):`);
      lines.push(`        self.capacity = capacity`);
      lines.push(`        self._data = OrderedDict()`);
      lines.push("");
      lines.push(`    def get(self, key: str):`);
      lines.push(`        if key not in self._data:`);
      lines.push(`            return None`);
      lines.push(`        self._data.move_to_end(key)`);
      lines.push(`        return self._data[key]`);
      lines.push("");
      lines.push(`    def put(self, key: str, value) -> None:`);
      lines.push(`        self._data[key] = value`);
      lines.push(`        self._data.move_to_end(key)`);
      lines.push(`        if len(self._data) > self.capacity:`);
      lines.push(`            self._data.popitem(last=False)`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "batch_reconciler",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const col = toSnake(mod.collectionWords);
      const numF = toSnake(fn.numericField.words);
      const strF = toSnake(fn.stringField.words);
      const idxIdent = makeCompoundIdent(rng, "snake", mod.collectionWords);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`# compact ${mod.pack.name} snapshot`);
      lines.push(`def reconcile_${col}(rows: list[dict], limit: int = ${fn.threshold}):`);
      lines.push(`    if not rows:`);
      lines.push(`        return {}`);
      lines.push(`    total = 0`);
      lines.push(`    ${idxIdent} = {r["${strF}"]: (r.get("${numF}", 0), r.get("ok", True)) for r in rows}`);
      lines.push(`    out = {}`);
      lines.push(`    for key, (val, ok) in ${idxIdent}.items():`);
      lines.push(`        if not ok or val <= 0:`);
      lines.push(`            continue`);
      lines.push(`        total += val`);
      lines.push(`        if total > limit:`);
      lines.push(`            break`);
      lines.push(`        out[key] = val`);
      lines.push(`    return out`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "config_normalizer",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const boolF = toSnake(fn.boolField.words);
      const numF = toSnake(fn.numericField.words);
      const boundIdent = makeCompoundIdent(rng, "snake", ["budget", "limit"]);
      const lines: string[] = [];
      lines.push(`def normalize_${toSnake(mod.entityWords)}(raw: dict) -> dict:`);
      lines.push(`    if not raw:`);
      lines.push(`        return {}`);
      lines.push(`    ${boundIdent} = max(1, min(${fn.threshold}, int(raw.get("${numF}", 1))))`);
      lines.push(`    active = not bool(raw.get("${boolF}", False))`);
      lines.push(`    tag = str(raw.get("tag", "${fn.statusOk}")).strip().lower()`);
      lines.push(`    return {"limit": ${boundIdent}, "active": active, "tag": tag}`);
      return clampToTargetLines(lines);
    },
  },
];

export function emitPythonPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x91e7);
  const arch = pickArchetype(rng, PYTHON_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
