export type AbstractType = "string" | "int" | "float" | "bool" | "bytes" | "timestamp";

export interface DomainField {
  words: string[];
  type: AbstractType;
  sampleValues: string[];
}

export interface DomainPack {
  name: string;
  entities: string[][]; // words for Pascal/camel/snake
  collections: string[][];
  verbs: string[][];
  fields: DomainField[];
  statuses: string[];
  errors: string[];
  comments: string[];
  prefixes: string[];
  paths: string[];
  tables: string[];
}

export const DOMAIN_PACKS: DomainPack[] = [
  {
    name: "cache",
    entities: [["cache", "entry"], ["lru", "node"], ["ttl", "policy"], ["bucket", "state"], ["shard", "slot"]],
    collections: [["entries"], ["buckets"], ["hot", "keys"], ["expired", "items"]],
    verbs: [["evict"], ["fetch"], ["warm", "up"], ["compact"], ["prune"], ["resolve"]],
    fields: [
      { words: ["key"], type: "string", sampleValues: ['"session:v2"', '"user:48"', '"cfg:main"'] },
      { words: ["ttl", "ms"], type: "int", sampleValues: ["3000", "60000", "15000", "500"] },
      { words: ["hit", "count"], type: "int", sampleValues: ["0", "1", "16", "64"] },
      { words: ["size", "bytes"], type: "int", sampleValues: ["256", "1024", "4096"] },
      { words: ["stale"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["ratio"], type: "float", sampleValues: ["0.75", "0.9", "1.25"] },
    ],
    statuses: ["hit", "miss", "stale", "evicted", "warming"],
    errors: ["cache miss", "capacity exceeded", "invalid key", "entry expired"],
    comments: [
      "evict oldest entries once capacity budget is reached",
      "skip stale nodes while keeping hot keys resident",
      "recompute hit ratio after each pruning pass",
      "normalize ttl bounds before writing into the shard",
    ],
    prefixes: ["cache", "store", "mem", "kv"],
    paths: ["/var/cache/app", "/tmp/kv-store", "./cache/shards"],
    tables: ["cache_entries", "shard_stats", "eviction_log"],
  },
  {
    name: "queue",
    entities: [["job", "payload"], ["task", "batch"], ["worker", "state"], ["retry", "window"], ["dead", "letter"]],
    collections: [["jobs"], ["pending"], ["attempts"], ["batches"]],
    verbs: [["enqueue"], ["drain"], ["dispatch"], ["ack"], ["backoff"], ["requeue"]],
    fields: [
      { words: ["job", "id"], type: "string", sampleValues: ['"job_91a"', '"tsk_04f"', '"run_77c"'] },
      { words: ["priority"], type: "int", sampleValues: ["1", "3", "5", "10"] },
      { words: ["attempts"], type: "int", sampleValues: ["0", "2", "5"] },
      { words: ["max", "retries"], type: "int", sampleValues: ["3", "4", "6"] },
      { words: ["locked"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["delay", "sec"], type: "float", sampleValues: ["1.5", "2.0", "4.5"] },
    ],
    statuses: ["queued", "running", "retrying", "done", "failed"],
    errors: ["queue full", "max retries reached", "worker timeout", "empty batch"],
    comments: [
      "apply exponential backoff before returning to pending",
      "drain high priority tasks ahead of background jobs",
      "route poisoned payloads to the dead letter stream",
      "guard against duplicate acknowledgements from workers",
    ],
    prefixes: ["queue", "worker", "broker", "jobs"],
    paths: ["/var/spool/jobs", "./queues/main", "/run/worker.sock"],
    tables: ["job_queue", "worker_leases", "dead_letters"],
  },
  {
    name: "router",
    entities: [["route", "match"], ["http", "frame"], ["path", "node"], ["rate", "rule"], ["header", "map"]],
    collections: [["routes"], ["headers"], ["params"], ["middlewares"]],
    verbs: [["match"], ["dispatch"], ["rewrite"], ["forward"], ["parse", "path"], ["strip"]],
    fields: [
      { words: ["path"], type: "string", sampleValues: ['"/api/v1/health"', '"/users/:id"', '"/metrics"'] },
      { words: ["status", "code"], type: "int", sampleValues: ["200", "204", "404", "429", "503"] },
      { words: ["timeout", "ms"], type: "int", sampleValues: ["800", "2500", "5000"] },
      { words: ["keep", "alive"], type: "bool", sampleValues: ["true", "false"] },
      { words: ["method"], type: "string", sampleValues: ['"GET"', '"POST"', '"DELETE"'] },
      { words: ["weight"], type: "float", sampleValues: ["0.5", "1.0", "2.5"] },
    ],
    statuses: ["matched", "proxied", "blocked", "redirected", "fallback"],
    errors: ["route not found", "bad gateway", "header overflow", "upstream timeout"],
    comments: [
      "resolve dynamic segments before checking wildcard rules",
      "short circuit preflight checks with minimal allocation",
      "clamp upstream timeout to protect request workers",
      "strip hop-by-hop headers prior to proxying",
    ],
    prefixes: ["http", "edge", "proxy", "mux"],
    paths: ["/etc/nginx/conf.d", "./routes", "/var/log/access.log"],
    tables: ["route_rules", "upstream_nodes", "request_logs"],
  },
  {
    name: "auth",
    entities: [["token", "claim"], ["session", "row"], ["access", "scope"], ["key", "pair"], ["audit", "event"]],
    collections: [["claims"], ["sessions"], ["scopes"], ["revoked"]],
    verbs: [["verify"], ["rotate"], ["issue"], ["revoke"], ["digest"], ["check", "scope"]],
    fields: [
      { words: ["subject"], type: "string", sampleValues: ['"usr_82b"', '"svc_core"', '"bot_sync"'] },
      { words: ["expires", "at"], type: "int", sampleValues: ["3600", "7200", "86400"] },
      { words: ["version"], type: "int", sampleValues: ["1", "2", "3"] },
      { words: ["active"], type: "bool", sampleValues: ["true", "false"] },
      { words: ["role"], type: "string", sampleValues: ['"member"', '"admin"', '"viewer"'] },
      { words: ["skew", "sec"], type: "float", sampleValues: ["5.0", "30.0", "60.0"] },
    ],
    statuses: ["valid", "expired", "revoked", "pending", "rotated"],
    errors: ["invalid signature", "token expired", "missing scope", "session revoked"],
    comments: [
      "compare digests in constant time to prevent leaks",
      "allow a narrow clock skew across regional nodes",
      "invalidate active tokens when role changes occur",
      "rotate signing keys ahead of expiration window",
    ],
    prefixes: ["auth", "vault", "acl", "jwt"],
    paths: ["/etc/ssl/certs", "./secrets/keys", "/var/log/auth.log"],
    tables: ["auth_sessions", "api_tokens", "audit_events"],
  },
  {
    name: "metrics",
    entities: [["sample", "point"], ["window", "stats"], ["span", "trace"], ["gauge", "value"], ["alert", "rule"]],
    collections: [["samples"], ["buckets"], ["traces"], ["alerts"]],
    verbs: [["record"], ["flush"], ["bucket"], ["rollup"], ["compute"], ["emit"]],
    fields: [
      { words: ["metric"], type: "string", sampleValues: ['"latency.p95"', '"cpu.load"', '"err.rate"'] },
      { words: ["value"], type: "float", sampleValues: ["0.42", "18.5", "99.2", "1.05"] },
      { words: ["count"], type: "int", sampleValues: ["12", "60", "240", "1024"] },
      { words: ["threshold"], type: "float", sampleValues: ["0.85", "50.0", "200.0"] },
      { words: ["muted"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["window", "sec"], type: "int", sampleValues: ["10", "30", "60", "300"] },
    ],
    statuses: ["healthy", "degraded", "firing", "resolved", "unknown"],
    errors: ["invalid sample", "buffer overflow", "collector offline", "skewed timestamp"],
    comments: [
      "aggregate samples into fixed duration rollup windows",
      "suppress noisy spikes below minimum sample count",
      "flush buffered spans before process shutdown",
      "flag breaches only when sustained across intervals",
    ],
    prefixes: ["otel", "stat", "probe", "pulse"],
    paths: ["/var/lib/metrics", "./telemetry/out", "/proc/stat"],
    tables: ["metric_samples", "alert_states", "span_traces"],
  },
  {
    name: "storage",
    entities: [["chunk", "meta"], ["blob", "header"], ["index", "page"], ["wal", "record"], ["snap", "manifest"]],
    collections: [["chunks"], ["pages"], ["blocks"], ["segments"]],
    verbs: [["commit"], ["append"], ["compact"], ["sync"], ["slice"], ["verify", "sum"]],
    fields: [
      { words: ["offset"], type: "int", sampleValues: ["0", "512", "4096", "8192"] },
      { words: ["length"], type: "int", sampleValues: ["64", "256", "1024", "2048"] },
      { words: ["checksum"], type: "string", sampleValues: ['"a1b2c3"', '"f09d4e"', '"7c82a0"'] },
      { words: ["dirty"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["level"], type: "int", sampleValues: ["0", "1", "2", "3"] },
      { words: ["fill"], type: "float", sampleValues: ["0.62", "0.81", "0.94"] },
    ],
    statuses: ["synced", "dirty", "sealed", "corrupt", "compacting"],
    errors: ["checksum mismatch", "short write", "segment locked", "page out of bounds"],
    comments: [
      "verify frame checksum before advancing the cursor",
      "seal segment files once size crosses compaction line",
      "flush dirty pages in sequential offset order",
      "skip tombstoned records during snapshot rebuild",
    ],
    prefixes: ["fs", "wal", "store", "disk"],
    paths: ["/var/lib/data", "./segments/active", "/mnt/snapshots"],
    tables: ["blob_chunks", "wal_records", "snapshots"],
  },
  {
    name: "limiter",
    entities: [["token", "bucket"], ["quota", "state"], ["burst", "limit"], ["client", "key"], ["window", "log"]],
    collections: [["buckets"], ["clients"], ["windows"], ["rules"]],
    verbs: [["acquire"], ["refill"], ["consume"], ["throttle"], ["reset"], ["inspect"]],
    fields: [
      { words: ["client", "id"], type: "string", sampleValues: ['"ip:10.0.0.4"', '"org_41"', '"key_9a"'] },
      { words: ["remaining"], type: "int", sampleValues: ["0", "5", "40", "120"] },
      { words: ["capacity"], type: "int", sampleValues: ["60", "120", "600"] },
      { words: ["refill", "rate"], type: "float", sampleValues: ["1.5", "5.0", "12.5"] },
      { words: ["blocked"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["cost"], type: "int", sampleValues: ["1", "2", "5"] },
    ],
    statuses: ["allowed", "limited", "bursting", "cooldown", "bypassed"],
    errors: ["rate limit exceeded", "invalid cost", "quota missing", "clock drift"],
    comments: [
      "refill elapsed tokens before checking burst allowance",
      "reject negative costs to avoid inflating quota",
      "return retry delay when client hits hard cap",
      "keep idle client buckets eligible for eviction",
    ],
    prefixes: ["rate", "quota", "guard", "edge"],
    paths: ["/etc/limits.conf", "./state/quotas", "/var/run/limiter"],
    tables: ["rate_buckets", "quota_policies", "throttle_events"],
  },
  {
    name: "scheduler",
    entities: [["cron", "slot"], ["run", "plan"], ["timer", "tick"], ["lease", "hold"], ["drift", "report"]],
    collections: [["slots"], ["tasks"], ["leases"], ["windows"]],
    verbs: [["schedule"], ["claim"], ["tick"], ["cancel"], ["defer"], ["advance"]],
    fields: [
      { words: ["task", "name"], type: "string", sampleValues: ['"nightly-backup"', '"sync-index"', '"trim-logs"'] },
      { words: ["interval", "sec"], type: "int", sampleValues: ["30", "60", "300", "3600"] },
      { words: ["jitter", "ms"], type: "int", sampleValues: ["250", "500", "1500"] },
      { words: ["enabled"], type: "bool", sampleValues: ["true", "false"] },
      { words: ["drift", "ms"], type: "float", sampleValues: ["12.4", "48.0", "120.5"] },
      { words: ["epoch"], type: "int", sampleValues: ["10", "42", "108"] },
    ],
    statuses: ["scheduled", "claimed", "running", "skipped", "paused"],
    errors: ["lease conflict", "invalid interval", "missed window", "scheduler halted"],
    comments: [
      "spread scheduled ticks with bounded random jitter",
      "claim lease atomically so peers skip duplicate runs",
      "defer heavy jobs when drift exceeds tolerance",
      "advance next fire slot after clean completion",
    ],
    prefixes: ["cron", "sched", "tick", "loop"],
    paths: ["/etc/cron.d", "./schedules", "/var/log/cron.log"],
    tables: ["cron_tasks", "task_leases", "run_history"],
  },
  {
    name: "compiler",
    entities: [["ast", "node"], ["token", "span"], ["lex", "cursor"], ["ir", "block"], ["type", "env"]],
    collections: [["tokens"], ["nodes"], ["scopes"], ["errors"]],
    verbs: [["parse"], ["tokenize"], ["lower"], ["check"], ["fold"], ["emit"]],
    fields: [
      { words: ["lexeme"], type: "string", sampleValues: ['"let"', '"fn"', '"return"'] },
      { words: ["line"], type: "int", sampleValues: ["1", "12", "42", "128"] },
      { words: ["column"], type: "int", sampleValues: ["0", "4", "16", "32"] },
      { words: ["folded"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["depth"], type: "int", sampleValues: ["1", "2", "4", "8"] },
      { words: ["cost"], type: "float", sampleValues: ["0.5", "1.2", "3.8"] },
    ],
    statuses: ["parsed", "typed", "lowered", "invalid", "folded"],
    errors: ["unexpected token", "unclosed brace", "type mismatch", "stack overflow"],
    comments: [
      "advance cursor only after matching the closing token",
      "fold constant expressions before emitting bytecode",
      "preserve source spans so diagnostics stay precise",
      "unwind lexical scope when exiting block statements",
    ],
    prefixes: ["ast", "lex", "ir", "parse"],
    paths: ["./compiler/src", "./build/ir", "/tmp/parse.log"],
    tables: ["ast_nodes", "symbol_table", "type_errors"],
  },
  {
    name: "graphics",
    entities: [["mesh", "buf"], ["vec", "frame"], ["shader", "pass"], ["tile", "rect"], ["pixel", "row"]],
    collections: [["meshes"], ["lights"], ["tiles"], ["frames"]],
    verbs: [["render"], ["blend"], ["cull"], ["project"], ["sample"], ["bake"]],
    fields: [
      { words: ["label"], type: "string", sampleValues: ['"shadow-pass"', '"skybox"', '"hud"'] },
      { words: ["width"], type: "int", sampleValues: ["640", "1280", "1920", "2560"] },
      { words: ["height"], type: "int", sampleValues: ["480", "720", "1080", "1440"] },
      { words: ["alpha"], type: "float", sampleValues: ["0.25", "0.5", "0.85", "1.0"] },
      { words: ["culled"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["mip", "level"], type: "int", sampleValues: ["0", "1", "2", "4"] },
    ],
    statuses: ["drawn", "culled", "queued", "blended", "cached"],
    errors: ["shader compile failed", "missing uniform", "empty vertex buffer", "invalid viewport"],
    comments: [
      "skip off-screen tiles prior to fragment shading",
      "normalize blend alpha to prevent overexposure",
      "batch draw calls sharing the same material state",
      "clamp viewport dimensions to safe framebuffer bounds",
    ],
    prefixes: ["gfx", "gpu", "mesh", "tex"],
    paths: ["./shaders", "./assets/textures", "/tmp/frames"],
    tables: ["render_passes", "shader_cache", "frame_stats"],
  },
  {
    name: "database",
    entities: [["query", "plan"], ["txn", "frame"], ["row", "batch"], ["btree", "key"], ["pool", "conn"]],
    collections: [["rows"], ["pages"], ["plans"], ["conns"]],
    verbs: [["scan"], ["merge"], ["flush"], ["commit"], ["prune"], ["reindex"]],
    fields: [
      { words: ["table"], type: "string", sampleValues: ['"orders"', '"events"', '"accounts"'] },
      { words: ["page", "id"], type: "int", sampleValues: ["1", "8", "64", "512"] },
      { words: ["rows", "read"], type: "int", sampleValues: ["10", "100", "500", "2000"] },
      { words: ["locked"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["cost"], type: "float", sampleValues: ["1.4", "12.8", "84.5"] },
      { words: ["seq"], type: "int", sampleValues: ["100", "250", "900"] },
    ],
    statuses: ["committed", "scanning", "waiting", "aborted", "reindexed"],
    errors: ["deadlock detected", "constraint violation", "connection closed", "stale snapshot"],
    comments: [
      "prefer index range scans over sequential table reads",
      "abort long transactions holding exclusive row locks",
      "batch dirty page flushes to amortize disk fsync",
      "release idle pool connections once timeout expires",
    ],
    prefixes: ["db", "sql", "txn", "idx"],
    paths: ["/var/lib/pg", "./migrations", "/tmp/wal"],
    tables: ["query_plans", "active_txns", "index_stats"],
  },
  {
    name: "ml",
    entities: [["tensor", "slice"], ["batch", "norm"], ["grad", "step"], ["layer", "cfg"], ["eval", "score"]],
    collections: [["batches"], ["weights"], ["scores"], ["epochs"]],
    verbs: [["train"], ["score"], ["prune"], ["clip"], ["encode"], ["rank"]],
    fields: [
      { words: ["model"], type: "string", sampleValues: ['"embed-v3"', '"rerank"', '"tiny-lm"'] },
      { words: ["epoch"], type: "int", sampleValues: ["1", "4", "12", "30"] },
      { words: ["loss"], type: "float", sampleValues: ["0.08", "0.24", "0.61", "1.12"] },
      { words: ["batch", "size"], type: "int", sampleValues: ["16", "32", "64", "128"] },
      { words: ["frozen"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["lr"], type: "float", sampleValues: ["0.001", "0.003", "0.01"] },
    ],
    statuses: ["converged", "training", "pruned", "diverged", "eval"],
    errors: ["nan gradient", "shape mismatch", "out of memory", "empty batch"],
    comments: [
      "clip gradient norms before applying optimizer update",
      "skip frozen layers while accumulating backward stats",
      "normalize token logits to keep softmax stable",
      "halt early once validation loss plateaus",
    ],
    prefixes: ["ml", "vec", "opt", "emb"],
    paths: ["./checkpoints", "./datasets", "/tmp/eval"],
    tables: ["eval_runs", "model_weights", "batch_metrics"],
  },
  {
    name: "payments",
    entities: [["ledger", "row"], ["charge", "item"], ["payout", "job"], ["refund", "note"], ["escrow", "hold"]],
    collections: [["charges"], ["entries"], ["payouts"], ["refunds"]],
    verbs: [["capture"], ["settle"], ["refund"], ["reconcile"], ["hold"], ["void"]],
    fields: [
      { words: ["currency"], type: "string", sampleValues: ['"USD"', '"EUR"', '"GBP"', '"CZK"'] },
      { words: ["amount"], type: "int", sampleValues: ["500", "1999", "4500", "12000"] },
      { words: ["fee"], type: "float", sampleValues: ["0.29", "1.45", "3.20"] },
      { words: ["settled"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["retries"], type: "int", sampleValues: ["0", "1", "3"] },
      { words: ["rate"], type: "float", sampleValues: ["1.0", "0.92", "1.08"] },
    ],
    statuses: ["settled", "authorized", "pending", "disputed", "refunded"],
    errors: ["insufficient funds", "card declined", "duplicate idempotency key", "currency mismatch"],
    comments: [
      "verify idempotency key before recording ledger debit",
      "keep integer minor units to avoid floating point drift",
      "reconcile pending settlements against gateway totals",
      "skip already captured charges during retry replay",
    ],
    prefixes: ["pay", "led", "inv", "tx"],
    paths: ["./ledgers", "/var/log/billing", "./payouts"],
    tables: ["ledger_entries", "payment_intents", "payout_runs"],
  },
  {
    name: "telemetry",
    entities: [["event", "batch"], ["log", "frame"], ["sink", "state"], ["trace", "link"], ["drop", "count"]],
    collections: [["events"], ["sinks"], ["spans"], ["buffers"]],
    verbs: [["ingest"], ["buffer"], ["ship"], ["sample"], ["redact"], ["drain"]],
    fields: [
      { words: ["service"], type: "string", sampleValues: ['"api-edge"', '"worker"', '"auth-svc"'] },
      { words: ["seq", "num"], type: "int", sampleValues: ["1", "42", "512", "4096"] },
      { words: ["latency", "ms"], type: "float", sampleValues: ["4.2", "18.9", "124.5"] },
      { words: ["redacted"], type: "bool", sampleValues: ["false", "true"] },
      { words: ["bytes"], type: "int", sampleValues: ["128", "1024", "8192"] },
      { words: ["sample", "rate"], type: "float", sampleValues: ["0.1", "0.5", "1.0"] },
    ],
    statuses: ["shipped", "buffered", "dropped", "sampled", "retried"],
    errors: ["sink unreachable", "queue saturated", "invalid envelope", "payload too large"],
    comments: [
      "redact sensitive headers before leaving edge memory",
      "drop low-priority debug logs under backpressure",
      "flush partial batches when shutdown signal arrives",
      "preserve trace parent id across async boundaries",
    ],
    prefixes: ["log", "evt", "trc", "sink"],
    paths: ["/var/log/app", "./telemetry", "/run/otel.sock"],
    tables: ["event_logs", "trace_spans", "sink_health"],
  },
];

export function toCamel(words: string[]): string {
  return words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w[0]!.toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
}

export function toPascal(words: string[]): string {
  return words.map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase()).join("");
}

export function toSnake(words: string[]): string {
  return words.map((w) => w.toLowerCase()).join("_");
}

export function toKebab(words: string[]): string {
  return words.map((w) => w.toLowerCase()).join("-");
}
