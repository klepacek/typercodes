import type { LanguageId } from "./types";

export interface CollectionItemDTO {
  id: string;
  title: string;
  code: string;
  position: number;
}

export interface CollectionDTO {
  id: string;
  slug: string;
  ownerUsername: string;
  title: string;
  description: string;
  language: LanguageId;
  isPublic: boolean;
  playCount: number;
  itemCount: number;
  featured?: boolean;
  createdAt: string;
  items?: CollectionItemDTO[];
}

export const FEATURED_COLLECTIONS: CollectionDTO[] = [
  {
    id: "featured-ts-generics",
    slug: "ts-generics-drills",
    ownerUsername: "typer.codes",
    title: "TypeScript Generics Drills",
    description: "Sharp drills covering mapped types, conditional inference, constrained helpers, and discriminated unions.",
    language: "typescript",
    isPublic: true,
    playCount: 0,
    itemCount: 4,
    featured: true,
    createdAt: "2026-12-26T00:00:00.000Z",
    items: [
      {
        id: "ts-g-1",
        position: 0,
        title: "DeepPartial Mapped Type",
        code: `type DeepPartial<T> = {\n  [K in keyof T]?: T[K] extends object\n    ? DeepPartial<T[K]>\n    : T[K];\n};`,
      },
      {
        id: "ts-g-2",
        position: 1,
        title: "Constrained Key Picker",
        code: `export function pick<T extends object, K extends keyof T>(\n  source: T,\n  keys: readonly K[]\n): Pick<T, K> {\n  const out = {} as Pick<T, K>;\n  for (const key of keys) {\n    out[key] = source[key];\n  }\n  return out;\n}`,
      },
      {
        id: "ts-g-3",
        position: 2,
        title: "Unwrap Promise with infer",
        code: `type AwaitedValue<T> = T extends Promise<infer U>\n  ? AwaitedValue<U>\n  : T;\n\nfunction resolveData<T>(value: T): AwaitedValue<T> {\n  return value as AwaitedValue<T>;\n}`,
      },
      {
        id: "ts-g-4",
        position: 3,
        title: "Discriminated Result Helper",
        code: `type Result<T, E = Error> =\n  | { ok: true; value: T }\n  | { ok: false; error: E };\n\nexport const ok = <T>(value: T): Result<T, never> => ({\n  ok: true,\n  value,\n});`,
      },
    ],
  },
  {
    id: "featured-rust-borrow",
    slug: "rust-borrow-checker",
    ownerUsername: "typer.codes",
    title: "Rust Borrow Checker Patterns",
    description: "Practice lifetimes, slices, Option/Result combinators, and mutable borrows without losing rhythm.",
    language: "rust",
    isPublic: true,
    playCount: 0,
    itemCount: 4,
    featured: true,
    createdAt: "2026-12-26T00:00:00.000Z",
    items: [
      {
        id: "rs-b-1",
        position: 0,
        title: "Explicit Lifetime Slice",
        code: `fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {\n    if x.len() >= y.len() {\n        x\n    } else {\n        y\n    }\n}`,
      },
      {
        id: "rs-b-2",
        position: 1,
        title: "Split First Mutably",
        code: `fn take_head<'a, T>(items: &mut &'a [T]) -> Option<&'a T> {\n    let (head, tail) = items.split_first()?;\n    *items = tail;\n    Some(head)\n}`,
      },
      {
        id: "rs-b-3",
        position: 2,
        title: "Entry API Word Counter",
        code: `use std::collections::HashMap;\n\npub fn count_words(text: &str) -> HashMap<&str, usize> {\n    let mut map = HashMap::new();\n    for word in text.split_whitespace() {\n        *map.entry(word).or_insert(0) += 1;\n    }\n    map\n}`,
      },
      {
        id: "rs-b-4",
        position: 3,
        title: "Result Mapping Pipeline",
        code: `pub fn parse_port(raw: &str) -> Result<u16, String> {\n    raw.trim()\n        .parse::<u16>()\n        .map_err(|err| format!("invalid port: {err}"))\n}`,
      },
    ],
  },
  {
    id: "featured-python-async",
    slug: "python-async-idioms",
    ownerUsername: "typer.codes",
    title: "Python Async & Idioms",
    description: "Clean modern Python drills featuring asyncio gather, context managers, dataclasses, and comprehensions.",
    language: "python",
    isPublic: true,
    playCount: 0,
    itemCount: 4,
    featured: true,
    createdAt: "2026-12-26T00:00:00.000Z",
    items: [
      {
        id: "py-a-1",
        position: 0,
        title: "Bounded Concurrency Gather",
        code: `import asyncio\n\nasync def fetch_all(items: list[str], limit: int = 4) -> list[str]:\n    sem = asyncio.Semaphore(limit)\n\n    async def run(item: str) -> str:\n        async with sem:\n            await asyncio.sleep(0.05)\n            return item.strip().lower()\n\n    return await asyncio.gather(*(run(x) for x in items))`,
      },
      {
        id: "py-a-2",
        position: 1,
        title: "Frozen Dataclass Config",
        code: `from dataclasses import dataclass, field\n\n@dataclass(frozen=True, slots=True)\nclass RetryPolicy:\n    attempts: int = 3\n    backoff: float = 0.25\n    codes: tuple[int, ...] = field(default=(429, 502, 503))`,
      },
      {
        id: "py-a-3",
        position: 2,
        title: "Async Context Manager",
        code: `from contextlib import asynccontextmanager\n\n@asynccontextmanager\nasync def timer(label: str):\n    loop = asyncio.get_running_loop()\n    start = loop.time()\n    try:\n        yield\n    finally:\n        elapsed = loop.time() - start\n        print(f"{label}: {elapsed:.3f}s")`,
      },
      {
        id: "py-a-4",
        position: 3,
        title: "Grouping Comprehension",
        code: `def group_by_prefix(words: list[str]) -> dict[str, list[str]]:\n    buckets: dict[str, list[str]] = {}\n    for word in sorted(set(words)):\n        key = word[:2].lower()\n        buckets.setdefault(key, []).append(word)\n    return buckets`,
      },
    ],
  },
];

export function getFeaturedCollection(slug: string): CollectionDTO | null {
  return FEATURED_COLLECTIONS.find((c) => c.slug === slug) ?? null;
}
