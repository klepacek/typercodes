import { createRng } from "../prng";
import { toCamel, toPascal, toSnake } from "../vocab";
import type { ProceduralModule } from "../ast";
import { clampToTargetLines, makeCompoundIdent, pickArchetype, type Archetype, type ArchetypeResult } from "./shared";

const RUST_ARCHETYPES: Archetype[] = [
  {
    id: "enum_state_machine",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const s = mod.pack.statuses;
      const lines: string[] = [];
      lines.push(`#[derive(Debug, Clone, PartialEq)]`);
      lines.push(`pub enum ${entity}State {`);
      lines.push(`    ${toPascal([s[0]!])},`);
      lines.push(`    ${toPascal([s[1]!])}(usize),`);
      lines.push(`    ${toPascal([s[2]!])},`);
      lines.push(`}`);
      lines.push("");
      lines.push(`impl ${entity}State {`);
      lines.push(`    pub fn advance(self, n: usize) -> Self {`);
      lines.push(`        match self {`);
      lines.push(`            Self::${toPascal([s[0]!])} => Self::${toPascal([s[1]!])}(n),`);
      lines.push(`            Self::${toPascal([s[1]!])}(v) if v + n > ${mod.functions[0]!.threshold} => Self::${toPascal([s[2]!])},`);
      lines.push(`            Self::${toPascal([s[1]!])}(v) => Self::${toPascal([s[1]!])}(v + n),`);
      lines.push(`            other => other,`);
      lines.push(`        }`);
      lines.push(`    }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "generic_trait_impl",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const numF = toSnake(fn.numericField.words);
      const lines: string[] = [];
      lines.push(`pub trait Scorable {`);
      lines.push(`    fn score(&self) -> usize;`);
      lines.push(`}`);
      lines.push("");
      lines.push(`pub struct ${entity} {`);
      lines.push(`    pub ${numF}: usize,`);
      lines.push(`}`);
      lines.push("");
      lines.push(`impl Scorable for ${entity} {`);
      lines.push(`    fn score(&self) -> usize {`);
      lines.push(`        self.${numF}.min(${fn.threshold})`);
      lines.push(`    }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "hashmap_tally",
    emit(mod) {
      const col = toSnake(mod.collectionWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`use std::collections::HashMap;`);
      lines.push("");
      lines.push(`pub fn tally_${col}(${col}: &[(String, usize)]) -> HashMap<String, usize> {`);
      lines.push(`    let mut counts = HashMap::new();`);
      lines.push(`    for (key, value) in ${col} {`);
      lines.push(`        if *value <= ${fn.threshold} {`);
      lines.push(`            *counts.entry(key.clone()).or_insert(0) += *value;`);
      lines.push(`        }`);
      lines.push(`    }`);
      lines.push(`    counts`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "error_propagation",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`use std::fs;`);
      lines.push(`use std::io;`);
      lines.push("");
      lines.push(`pub fn read_limit(path: &str) -> io::Result<usize> {`);
      lines.push(`    let raw = fs::read_to_string(path)?;`);
      lines.push(`    let parsed = raw.trim().parse::<usize>().unwrap_or(${fn.threshold});`);
      lines.push(`    Ok(parsed.clamp(1, ${fn.threshold * 4}))`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "async_channel_worker",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`use tokio::sync::mpsc;`);
      lines.push("");
      lines.push(`pub async fn run_${toSnake(mod.entityWords)}(mut rx: mpsc::Receiver<usize>) -> usize {`);
      lines.push(`    let mut total = 0;`);
      lines.push(`    while let Some(val) = rx.recv().await {`);
      lines.push(`        if val <= ${mod.functions[0]!.threshold} {`);
      lines.push(`            total += val;`);
      lines.push(`        }`);
      lines.push(`    }`);
      lines.push(`    total // ${entity}`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "unit_tests",
    emit(mod) {
      const slug = toSnake(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`pub fn clamp_${slug}(value: usize, limit: usize) -> Option<usize> {`);
      lines.push(`    if limit == 0 { return None; }`);
      lines.push(`    Some(value.min(limit))`);
      lines.push(`}`);
      lines.push("");
      lines.push(`#[cfg(test)]`);
      lines.push(`mod tests {`);
      lines.push(`    use super::*;`);
      lines.push(`    #[test]`);
      lines.push(`    fn clamps_to_limit() {`);
      lines.push(`        assert_eq!(clamp_${slug}(${fn.threshold + 9}, ${fn.threshold}), Some(${fn.threshold}));`);
      lines.push(`        assert_eq!(clamp_${slug}(4, 0), None);`);
      lines.push(`    }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "ring_buffer",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`pub struct ${entity}Ring<T> {`);
      lines.push(`    buf: Vec<Option<T>>,`);
      lines.push(`    head: usize,`);
      lines.push(`    len: usize,`);
      lines.push(`}`);
      lines.push("");
      lines.push(`impl<T> ${entity}Ring<T> {`);
      lines.push(`    pub fn push(&mut self, item: T) -> bool {`);
      lines.push(`        if self.len == self.buf.len() { return false; }`);
      lines.push(`        let idx = (self.head + self.len) % self.buf.len();`);
      lines.push(`        self.buf[idx] = Some(item);`);
      lines.push(`        self.len += 1;`);
      lines.push(`        true`);
      lines.push(`    }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "iterator_filter",
    emit(mod) {
      const col = toSnake(mod.collectionWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`pub fn sum_valid(${col}: &[usize], limit: usize) -> usize {`);
      lines.push(`    ${col}`);
      lines.push(`        .iter()`);
      lines.push(`        .copied()`);
      lines.push(`        .filter(|&v| v > 0 && v <= limit)`);
      lines.push(`        .take(${fn.stepLimit * 4})`);
      lines.push(`        .sum()`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "slice_reconciler",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const col = toSnake(mod.collectionWords);
      const limitIdent = makeCompoundIdent(rng, "snake", ["budget", "limit"]);
      const lines: string[] = [];
      lines.push(`pub fn reconcile_${col}(${col}: &[(usize, bool)], cap: usize) -> Vec<usize> {`);
      lines.push(`    if ${col}.is_empty() { return Vec::new(); }`);
      lines.push(`    let ${limitIdent} = cap.clamp(1, ${fn.threshold});`);
      lines.push(`    let mut out = Vec::with_capacity(${col}.len());`);
      lines.push(`    for &(val, ok) in ${col} {`);
      lines.push(`        if !ok || val == 0 { continue; }`);
      lines.push(`        if out.len() >= ${limitIdent} { break; }`);
      lines.push(`        out.push(val.min(${fn.threshold}));`);
      lines.push(`    }`);
      lines.push(`    out`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
];

const GO_ARCHETYPES: Archetype[] = [
  {
    id: "http_handler",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`func Handle${entity}(w http.ResponseWriter, r *http.Request) {`);
      lines.push(`  if r.Method != http.MethodGet {`);
      lines.push(`    http.Error(w, "method not allowed", http.StatusMethodNotAllowed)`);
      lines.push(`    return`);
      lines.push(`  }`);
      lines.push(`  w.Header().Set("Content-Type", "application/json")`);
      lines.push(`  _ = json.NewEncoder(w).Encode(map[string]any{`);
      lines.push(`    "status": "${fn.statusOk}",`);
      lines.push(`    "limit": ${fn.threshold},`);
      lines.push(`  })`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "worker_pool",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`func Run${entity}s(ctx context.Context, in <-chan string) ([]string, error) {`);
      lines.push(`  var out []string`);
      lines.push(`  for {`);
      lines.push(`    select {`);
      lines.push(`    case <-ctx.Done():`);
      lines.push(`      return out, ctx.Err()`);
      lines.push(`    case item, ok := <-in:`);
      lines.push(`      if !ok { return out, nil }`);
      lines.push(`      if len(out) < ${fn.threshold} { out = append(out, item) }`);
      lines.push(`    }`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "mutex_store",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`type ${entity}Store struct {`);
      lines.push(`  mu    sync.RWMutex`);
      lines.push(`  items map[string]int`);
      lines.push(`}`);
      lines.push("");
      lines.push(`func (s *${entity}Store) Set(key string, val int) bool {`);
      lines.push(`  s.mu.Lock()`);
      lines.push(`  defer s.mu.Unlock()`);
      lines.push(`  if len(s.items) >= ${fn.threshold} { return false }`);
      lines.push(`  s.items[key] = val`);
      lines.push(`  return true`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "interface_service",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`type ${entity}Repo interface {`);
      lines.push(`  Find(ctx context.Context, id string) (string, error)`);
      lines.push(`}`);
      lines.push("");
      lines.push(`func FetchOrDefault(ctx context.Context, repo ${entity}Repo, id string) string {`);
      lines.push(`  val, err := repo.Find(ctx, id)`);
      lines.push(`  if err != nil || val == "" {`);
      lines.push(`    return "${mod.functions[0]!.statusFallback}"`);
      lines.push(`  }`);
      lines.push(`  return val`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "table_driven_test",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`func Test${entity}Limit(t *testing.T) {`);
      lines.push(`  cases := []struct {`);
      lines.push(`    in   int`);
      lines.push(`    want bool`);
      lines.push(`  }{`);
      lines.push(`    {in: 0, want: true},`);
      lines.push(`    {in: ${fn.threshold}, want: true},`);
      lines.push(`    {in: ${fn.threshold + 1}, want: false},`);
      lines.push(`  }`);
      lines.push(`  for _, tc := range cases {`);
      lines.push(`    if got := tc.in <= ${fn.threshold}; got != tc.want {`);
      lines.push(`      t.Fatalf("got %v, want %v", got, tc.want)`);
      lines.push(`    }`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "cli_flags",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`func main() {`);
      lines.push(`  limit := flag.Int("limit", ${fn.threshold}, "max items")`);
      lines.push(`  dryRun := flag.Bool("dry-run", false, "skip writes")`);
      lines.push(`  flag.Parse()`);
      lines.push(`  if *limit <= 0 {`);
      lines.push(`    log.Fatal("${fn.errorMsg}")`);
      lines.push(`  }`);
      lines.push(`  fmt.Printf("running limit=%d dry=%v\\n", *limit, *dryRun)`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "error_wrap",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`func loadConfig(path string) ([]byte, error) {`);
      lines.push(`  data, err := os.ReadFile(path)`);
      lines.push(`  if err != nil {`);
      lines.push(`    return nil, fmt.Errorf("read %s: %w", path, err)`);
      lines.push(`  }`);
      lines.push(`  if len(data) == 0 {`);
      lines.push(`    return nil, fmt.Errorf("${fn.errorMsg}")`);
      lines.push(`  }`);
      lines.push(`  return data, nil`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "binary_search",
    emit(mod) {
      const col = toCamel(mod.collectionWords);
      const lines: string[] = [];
      lines.push(`func searchIndex(${col} []int, target int) int {`);
      lines.push(`  low, high := 0, len(${col})`);
      lines.push(`  for low < high {`);
      lines.push(`    mid := low + (high-low)/2`);
      lines.push(`    if ${col}[mid] < target {`);
      lines.push(`      low = mid + 1`);
      lines.push(`    } else {`);
      lines.push(`      high = mid`);
      lines.push(`    }`);
      lines.push(`  }`);
      lines.push(`  return low`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "batch_dispatcher",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const limitIdent = makeCompoundIdent(rng, "camel", ["budget", "limit"]);
      const lines: string[] = [];
      lines.push(`func Dispatch${toPascal(mod.entityWords)}(items []string, cap int) ([]string, error) {`);
      lines.push(`  if len(items) == 0 { return nil, nil }`);
      lines.push(`  ${limitIdent} := min(max(cap, 1), ${fn.threshold})`);
      lines.push(`  out := make([]string, 0, ${limitIdent})`);
      lines.push(`  for _, raw := range items {`);
      lines.push(`    trimmed := strings.TrimSpace(raw)`);
      lines.push(`    if trimmed == "" { continue }`);
      lines.push(`    out = append(out, trimmed)`);
      lines.push(`    if len(out) >= ${limitIdent} { break }`);
      lines.push(`  }`);
      lines.push(`  return out, nil`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
];

const C_ARCHETYPES: Archetype[] = [
  {
    id: "ring_buffer",
    emit(mod) {
      const slug = toSnake(mod.entityWords);
      const cap = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `typedef struct {`,
        `  int data[${cap}];`,
        `  size_t head, count;`,
        `} ${slug}_ring_t;`,
        ``,
        `int ring_push(${slug}_ring_t *r, int val) {`,
        `  if (!r || r->count >= ${cap}) return -1;`,
        `  r->data[(r->head + r->count) % ${cap}] = val;`,
        `  r->count++;`,
        `  return 0;`,
        `}`,
      ]);
    },
  },
  {
    id: "linked_list",
    emit() {
      return clampToTargetLines([
        `typedef struct Node {`,
        `  int value;`,
        `  struct Node *next;`,
        `} Node;`,
        ``,
        `size_t list_len(const Node *head) {`,
        `  size_t n = 0;`,
        `  for (const Node *cur = head; cur != NULL; cur = cur->next) {`,
        `    n++;`,
        `  }`,
        `  return n;`,
        `}`,
      ]);
    },
  },
  {
    id: "binary_search",
    emit() {
      return clampToTargetLines([
        `int bsearch_int(const int *arr, size_t len, int target) {`,
        `  size_t lo = 0, hi = len;`,
        `  while (lo < hi) {`,
        `    size_t mid = lo + (hi - lo) / 2;`,
        `    if (arr[mid] < target) lo = mid + 1;`,
        `    else hi = mid;`,
        `  }`,
        `  return (lo < len && arr[lo] == target) ? (int)lo : -1;`,
        `}`,
      ]);
    },
  },
  {
    id: "bitmask_flags",
    emit() {
      return clampToTargetLines([
        `#define FLAG_READ  (1u << 0)`,
        `#define FLAG_WRITE (1u << 1)`,
        `#define FLAG_EXEC  (1u << 2)`,
        ``,
        `static inline int has_flag(unsigned mask, unsigned flag) {`,
        `  return (mask & flag) == flag;`,
        `}`,
        `static inline unsigned set_flag(unsigned mask, unsigned flag) {`,
        `  return mask | flag;`,
        `}`,
      ]);
    },
  },
  {
    id: "cli_argv",
    emit(mod) {
      return clampToTargetLines([
        `int main(int argc, char **argv) {`,
        `  int limit = ${mod.functions[0]!.threshold};`,
        `  for (int i = 1; i < argc; i++) {`,
        `    if (strcmp(argv[i], "--limit") == 0 && i + 1 < argc) {`,
        `      limit = atoi(argv[++i]);`,
        `    }`,
        `  }`,
        `  printf("limit=%d\\n", limit);`,
        `  return limit > 0 ? 0 : 1;`,
        `}`,
      ]);
    },
  },
  {
    id: "token_scanner",
    emit() {
      return clampToTargetLines([
        `size_t count_words(const char *s) {`,
        `  size_t count = 0;`,
        `  int in_word = 0;`,
        `  for (; s && *s != '\\0'; s++) {`,
        `    if (*s == ' ' || *s == '\\t' || *s == '\\n') in_word = 0;`,
        `    else if (!in_word) { in_word = 1; count++; }`,
        `  }`,
        `  return count;`,
        `}`,
      ]);
    },
  },
];

const CPP_ARCHETYPES: Archetype[] = [
  {
    id: "raii_guard",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `template <typename Fn>`,
        `class ${entity}Guard {`,
        `  Fn cleanup_;`,
        `  bool active_ = true;`,
        `public:`,
        `  explicit ${entity}Guard(Fn fn) : cleanup_(std::move(fn)) {}`,
        `  ~${entity}Guard() { if (active_) cleanup_(); }`,
        `  void dismiss() noexcept { active_ = false; }`,
        `};`,
      ]);
    },
  },
  {
    id: "template_ring",
    emit(mod) {
      const cap = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `template <typename T, std::size_t N = ${cap}>`,
        `class FixedStack {`,
        `  std::array<T, N> buf_{};`,
        `  std::size_t size_ = 0;`,
        `public:`,
        `  bool push(const T& v) {`,
        `    if (size_ >= N) return false;`,
        `    buf_[size_++] = v;`,
        `    return true;`,
        `  }`,
        `};`,
      ]);
    },
  },
  {
    id: "unordered_cache",
    emit(mod) {
      return clampToTargetLines([
        `std::unordered_map<std::string, int> index_${toSnake(mod.collectionWords)}(`,
        `    const std::vector<std::string>& keys) {`,
        `  std::unordered_map<std::string, int> out;`,
        `  out.reserve(keys.size());`,
        `  for (const auto& k : keys) {`,
        `    out[k] += 1;`,
        `  }`,
        `  return out;`,
        `}`,
      ]);
    },
  },
  {
    id: "optional_parser",
    emit(mod) {
      return clampToTargetLines([
        `std::optional<int> parse_bounded(std::string_view raw, int limit = ${mod.functions[0]!.threshold}) {`,
        `  int val = 0;`,
        `  auto [ptr, ec] = std::from_chars(raw.data(), raw.data() + raw.size(), val);`,
        `  if (ec != std::errc{} || val < 0 || val > limit) {`,
        `    return std::nullopt;`,
        `  }`,
        `  return val;`,
        `}`,
      ]);
    },
  },
  {
    id: "stl_pipeline",
    emit(mod) {
      const col = toSnake(mod.collectionWords);
      return clampToTargetLines([
        `int sum_positive(const std::vector<int>& ${col}, int limit) {`,
        `  return std::accumulate(${col}.begin(), ${col}.end(), 0,`,
        `    [limit](int acc, int v) {`,
        `      return (v > 0 && v <= limit) ? acc + v : acc;`,
        `    });`,
        `}`,
      ]);
    },
  },
  {
    id: "mutex_queue",
    emit() {
      return clampToTargetLines([
        `class WorkQueue {`,
        `  std::mutex mu_;`,
        `  std::deque<int> items_;`,
        `public:`,
        `  void push(int v) {`,
        `    std::lock_guard<std::mutex> lock(mu_);`,
        `    items_.push_back(v);`,
        `  }`,
        `};`,
      ]);
    },
  },
  {
    id: "span_reconciler",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const limitIdent = makeCompoundIdent(rng, "snake", ["budget", "limit"]);
      return clampToTargetLines([
        `std::vector<int> compact_span(const std::vector<int>& rows, int cap) {`,
        `  if (rows.empty()) return {};`,
        `  const int ${limitIdent} = std::clamp(cap, 1, ${fn.threshold});`,
        `  std::vector<int> out;`,
        `  out.reserve(std::min<std::size_t>(rows.size(), ${limitIdent}));`,
        `  for (int v : rows) {`,
        `    if (v <= 0) continue;`,
        `    out.push_back(std::min(v, ${limitIdent}));`,
        `  }`,
        `  return out;`,
        `}`,
      ]);
    },
  },
];

const ZIG_ARCHETYPES: Archetype[] = [
  {
    id: "error_union_test",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const t = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `const std = @import("std");`,
        ``,
        `pub fn clamp${entity}(value: usize, limit: usize) !usize {`,
        `    if (limit == 0) return error.InvalidLimit;`,
        `    return @min(value, limit);`,
        `}`,
        ``,
        `test "clamps to limit" {`,
        `    const got = try clamp${entity}(${t + 4}, ${t});`,
        `    try std.testing.expectEqual(@as(usize, ${t}), got);`,
        `}`,
      ]);
    },
  },
  {
    id: "comptime_stack",
    emit(mod) {
      return clampToTargetLines([
        `pub fn Stack(comptime T: type, comptime N: usize) type {`,
        `    return struct {`,
        `        items: [N]T = undefined,`,
        `        len: usize = 0,`,
        `        pub fn push(self: *@This(), v: T) !void {`,
        `            if (self.len >= N) return error.Overflow;`,
        `            self.items[self.len] = v;`,
        `            self.len += 1;`,
        `        }`,
        `    };`,
        `} // ${mod.pack.name}`,
      ]);
    },
  },
  {
    id: "tagged_union",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const s = mod.pack.statuses;
      return clampToTargetLines([
        `pub const ${entity}Event = union(enum) {`,
        `    ${s[0]}: usize,`,
        `    ${s[1]}: []const u8,`,
        `    ${s[2]}: void,`,
        `};`,
        ``,
        `pub fn isDone(ev: ${entity}Event) bool {`,
        `    return switch (ev) {`,
        `        .${s[2]} => true,`,
        `        else => false,`,
        `    };`,
        `}`,
      ]);
    },
  },
  {
    id: "slice_builder",
    emit(mod) {
      return clampToTargetLines([
        `pub fn sumBounded(items: []const usize, limit: usize) usize {`,
        `    var total: usize = 0;`,
        `    for (items) |v| {`,
        `        if (v <= limit) total += v;`,
        `    }`,
        `    return total;`,
        `} // limit default ${mod.functions[0]!.threshold}`,
      ]);
    },
  },
  {
    id: "struct_iterator",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `pub const ${entity}Counter = struct {`,
        `    cur: usize = 0,`,
        `    max: usize,`,
        `    pub fn next(self: *@This()) ?usize {`,
        `        if (self.cur >= self.max) return null;`,
        `        defer self.cur += 1;`,
        `        return self.cur;`,
        `    }`,
        `};`,
      ]);
    },
  },
];

export function emitRustPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x4157);
  const arch = pickArchetype(rng, RUST_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
export function emitGoPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x6060);
  const arch = pickArchetype(rng, GO_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
export function emitCPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0xc0de);
  const arch = pickArchetype(rng, C_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
export function emitCppPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0xc990);
  const arch = pickArchetype(rng, CPP_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
export function emitZigPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x2190);
  const arch = pickArchetype(rng, ZIG_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
