import { createRng } from "../prng";
import { toCamel, toKebab, toPascal, toSnake } from "../vocab";
import type { ProceduralModule } from "../ast";
import { clampToTargetLines, mapType, pickArchetype, type Archetype, type ArchetypeResult } from "./shared";

const JAVA_ARCHETYPES: Archetype[] = [
  {
    id: "record_stream",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      const nf = toCamel(fn.numericField.words);
      const bf = toCamel(fn.boolField.words);
      return clampToTargetLines([
        `public record ${entity}(String name, int ${nf}, boolean ${bf}) {}`,
        ``,
        `public List<${entity}> select(List<${entity}> ${col}, int limit) {`,
        `    return ${col}.stream()`,
        `        .filter(item -> !item.${bf}() && item.${nf}() <= limit)`,
        `        .limit(${fn.stepLimit * 3})`,
        `        .toList();`,
        `}`,
      ]);
    },
  },
  {
    id: "rest_controller",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `@RestController`,
        `@RequestMapping("/api/${slug}")`,
        `public class ${entity}Controller {`,
        `    @GetMapping("/{id}")`,
        `    public ResponseEntity<String> get(@PathVariable String id) {`,
        `        if (id.isBlank()) return ResponseEntity.badRequest().build();`,
        `        return ResponseEntity.ok("${fn.statusOk}:" + id);`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "builder_pattern",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `public final class ${entity}Builder {`,
        `    private int limit = ${fn.threshold};`,
        `    private boolean strict = false;`,
        `    public ${entity}Builder limit(int value) {`,
        `        this.limit = value;`,
        `        return this;`,
        `    }`,
        `    public ${entity}Builder strict(boolean flag) {`,
        `        this.strict = flag;`,
        `        return this;`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "completable_future",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `public CompletableFuture<String> load${entity}(String key) {`,
        `    return CompletableFuture.supplyAsync(() -> key.trim())`,
        `        .thenApply(k -> k.isEmpty() ? "${fn.statusFallback}" : k)`,
        `        .exceptionally(ex -> "${fn.errorMsg}");`,
        `}`,
      ]);
    },
  },
  {
    id: "junit_test",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const t = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `class ${entity}Test {`,
        `    @Test`,
        `    void enforcesUpperLimit() {`,
        `        int clamped = Math.min(${t + 12}, ${t});`,
        `        assertEquals(${t}, clamped);`,
        `        assertTrue(clamped > 0);`,
        `    }`,
        `}`,
      ]);
    },
  },
];

const CSHARP_ARCHETYPES: Archetype[] = [
  {
    id: "linq_service",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      const nf = toPascal(fn.numericField.words);
      const bf = toPascal(fn.boolField.words);
      return clampToTargetLines([
        `public sealed record ${entity}(string Name, int ${nf}, bool ${bf});`,
        ``,
        `public static IReadOnlyList<${entity}> Filter(IEnumerable<${entity}> ${col}, int limit)`,
        `    => ${col}`,
        `        .Where(x => !x.${bf} && x.${nf} <= limit)`,
        `        .OrderByDescending(x => x.${nf})`,
        `        .ToList();`,
      ]);
    },
  },
  {
    id: "minimal_api",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `app.MapGet("/api/${slug}/{id}", (string id) =>`,
        `{`,
        `    if (string.IsNullOrWhiteSpace(id))`,
        `        return Results.BadRequest("${fn.errorMsg}");`,
        `    return Results.Ok(new { id, status = "${fn.statusOk}" });`,
        `});`,
      ]);
    },
  },
  {
    id: "pattern_switch",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `public static string Classify(int value) => value switch`,
        `{`,
        `    <= 0 => "${fn.statusFallback}",`,
        `    <= ${fn.threshold} => "${fn.statusOk}",`,
        `    _ => "overflow",`,
        `};`,
      ]);
    },
  },
  {
    id: "async_channel",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `public async Task<int> DrainAsync(ChannelReader<int> reader, CancellationToken ct)`,
        `{`,
        `    var total = 0;`,
        `    await foreach (var item in reader.ReadAllAsync(ct))`,
        `    {`,
        `        if (item <= ${fn.threshold}) total += item;`,
        `    }`,
        `    return total;`,
        `}`,
      ]);
    },
  },
  {
    id: "xunit_test",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const t = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `[Fact]`,
        `public void ${entity}_RespectsBudget()`,
        `{`,
        `    var actual = Math.Clamp(${t + 8}, 0, ${t});`,
        `    Assert.Equal(${t}, actual);`,
        `    Assert.InRange(actual, 1, ${t});`,
        `}`,
      ]);
    },
  },
];

const PHP_ARCHETYPES: Archetype[] = [
  {
    id: "collection_pipe",
    emit(mod) {
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `function filter_${toSnake(mod.entityWords)}(array $${col}, int $limit = ${fn.threshold}): array`,
        `{`,
        `    $active = array_filter($${col}, fn (array $item): bool =>`,
        `        empty($item['muted']) && ($item['value'] ?? 0) <= $limit`,
        `    );`,
        `    return ['status' => '${fn.statusOk}', 'items' => array_values($active)];`,
        `}`,
      ]);
    },
  },
  {
    id: "readonly_dto",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `readonly class ${entity}Dto`,
        `{`,
        `    public function __construct(`,
        `        public string $name,`,
        `        public int $limit = ${fn.threshold},`,
        `        public bool $active = true,`,
        `    ) {}`,
        `}`,
      ]);
    },
  },
  {
    id: "match_state",
    emit(mod) {
      const s = mod.pack.statuses;
      return clampToTargetLines([
        `function describeStatus(string $status): string`,
        `{`,
        `    return match ($status) {`,
        `        '${s[0]}' => 'ready to proceed',`,
        `        '${s[1]}' => 'in progress',`,
        `        '${s[2]}' => 'retry queued',`,
        `        default => 'unknown state',`,
        `    };`,
        `}`,
      ]);
    },
  },
  {
    id: "controller_action",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `public function store(Request $request): JsonResponse`,
        `{`,
        `    $limit = (int) $request->input('limit', ${fn.threshold});`,
        `    if ($limit <= 0) {`,
        `        return response()->json(['error' => '${fn.errorMsg}'], 422);`,
        `    }`,
        `    return response()->json(['status' => '${fn.statusOk}', 'limit' => $limit]);`,
        `}`,
      ]);
    },
  },
  {
    id: "phpunit_test",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const t = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `public function test${entity}ClampsLimit(): void`,
        `{`,
        `    $actual = min(${t + 5}, ${t});`,
        `    $this->assertSame(${t}, $actual);`,
        `    $this->assertGreaterThan(0, $actual);`,
        `}`,
      ]);
    },
  },
];

const RUBY_ARCHETYPES: Archetype[] = [
  {
    id: "service_module",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toSnake(mod.collectionWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `module ${entity}Service`,
        `  def self.filter(${col}, limit: ${fn.threshold})`,
        `    return [] if ${col}.empty? || limit <= 0`,
        `    ${col}.reject { |row| row[:muted] }`,
        `      .select { |row| row[:value] <= limit }`,
        `      .sort_by { |row| -row[:value] }`,
        `  end`,
        `end`,
      ]);
    },
  },
  {
    id: "active_class",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `class ${entity}Bucket`,
        `  attr_reader :limit, :items`,
        ``,
        `  def initialize(limit: ${fn.threshold})`,
        `    @limit = limit`,
        `    @items = []`,
        `  end`,
        ``,
        `  def push(item)`,
        `    return false if @items.size >= @limit`,
        `    @items << item`,
        `    true`,
        `  end`,
        `end`,
      ]);
    },
  },
  {
    id: "pattern_case",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `def classify(event)`,
        `  case event`,
        `  in { status: "${fn.statusOk}", value: v } if v <= ${fn.threshold}`,
        `    :accepted`,
        `  in { status: "${fn.statusFallback}" }`,
        `    :retry`,
        `  else`,
        `    :ignored`,
        `  end`,
        `end`,
      ]);
    },
  },
  {
    id: "rack_middleware",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `class ${entity}Middleware`,
        `  def initialize(app)`,
        `    @app = app`,
        `  end`,
        ``,
        `  def call(env)`,
        `    status, headers, body = @app.call(env)`,
        `    headers["x-pack"] = "${mod.pack.name}"`,
        `    [status, headers, body]`,
        `  end`,
        `end`,
      ]);
    },
  },
  {
    id: "rspec_spec",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const t = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `RSpec.describe ${entity} do`,
        `  it "respects the configured threshold" do`,
        `    values = [4, ${t}, ${t + 10}]`,
        `    kept = values.select { |v| v <= ${t} }`,
        `    expect(kept.size).to eq(2)`,
        `  end`,
        `end`,
      ]);
    },
  },
];

const SWIFT_ARCHETYPES: Archetype[] = [
  {
    id: "swiftui_view",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `struct ${entity}View: View {`,
        `    let status: String = "${fn.statusOk}"`,
        `    var body: some View {`,
        `        VStack(alignment: .leading, spacing: 8) {`,
        `            Text("${entity}").font(.headline)`,
        `            Text(status).foregroundStyle(.secondary)`,
        `        }`,
        `        .padding()`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "actor_store",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `actor ${entity}Store {`,
        `    private var cache: [String: Int] = [:]`,
        `    func get(_ key: String) -> Int? {`,
        `        cache[key]`,
        `    }`,
        `    func set(_ key: String, value: Int) {`,
        `        cache[key] = value`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "async_throws",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `func loadRemote(limit: Int = ${fn.threshold}) async throws -> [String] {`,
        `    guard limit > 0 else {`,
        `        throw URLError(.badURL)`,
        `    }`,
        `    try await Task.sleep(for: .milliseconds(25))`,
        `    return ["${fn.statusOk}", "${fn.statusFallback}"]`,
        `}`,
      ]);
    },
  },
  {
    id: "enum_result",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const s = mod.pack.statuses;
      return clampToTargetLines([
        `enum ${entity}State {`,
        `    case ${s[0]}`,
        `    case ${s[1]}(Int)`,
        `    case ${s[2]}(String)`,
        `}`,
      ]);
    },
  },
  {
    id: "protocol_ext",
    emit(mod) {
      const col = toCamel(mod.collectionWords);
      return clampToTargetLines([
        `extension Array where Element == Int {`,
        `    func clamped(to limit: Int = ${mod.functions[0]!.threshold}) -> [Int] {`,
        `        filter { $0 > 0 && $0 <= limit } // ${col}`,
        `    }`,
        `}`,
      ]);
    },
  },
];

const KOTLIN_ARCHETYPES: Archetype[] = [
  {
    id: "sealed_when",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `sealed interface ${entity}State {`,
        `    data object Idle : ${entity}State`,
        `    data class Ready(val count: Int) : ${entity}State`,
        `    data class Failed(val reason: String) : ${entity}State`,
        `}`,
        `fun labelOf(state: ${entity}State): String = when (state) {`,
        `    ${entity}State.Idle -> "idle"`,
        `    is ${entity}State.Ready -> "${fn.statusOk}:\${state.count}"`,
        `    is ${entity}State.Failed -> state.reason`,
        `}`,
      ]);
    },
  },
  {
    id: "coroutine_flow",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `fun streamValid(source: Flow<Int>, limit: Int = ${fn.threshold}): Flow<Int> =`,
        `    source`,
        `        .filter { it in 1..limit }`,
        `        .distinctUntilChanged()`,
        `        .take(${fn.stepLimit * 2})`,
      ]);
    },
  },
  {
    id: "data_repo",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `data class ${entity}(val id: String, val score: Int, val muted: Boolean)`,
        `fun selectTop(items: List<${entity}>, limit: Int = ${fn.threshold}): List<${entity}> =`,
        `    items.filter { !it.muted && it.score <= limit }`,
        `        .sortedByDescending { it.score }`,
      ]);
    },
  },
  {
    id: "dsl_builder",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `class ${entity}Spec {`,
        `    var limit: Int = ${fn.threshold}`,
        `    var tag: String = "${fn.statusOk}"`,
        `}`,
        `fun buildSpec(block: ${entity}Spec.() -> Unit): ${entity}Spec =`,
        `    ${entity}Spec().apply(block)`,
      ]);
    },
  },
  {
    id: "extension_ops",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `fun String.normalizeKey(maxLen: Int = ${fn.threshold}): String =`,
        `    trim().lowercase().replace(" ", "_").take(maxLen)`,
      ]);
    },
  },
];

const DART_ARCHETYPES: Archetype[] = [
  {
    id: "flutter_widget",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `class ${entity}Card extends StatelessWidget {`,
        `  const ${entity}Card({super.key, required this.title});`,
        `  final String title;`,
        `  @override`,
        `  Widget build(BuildContext context) {`,
        `    return Padding(`,
        `      padding: const EdgeInsets.all(16),`,
        `      child: Text(title),`,
        `    );`,
        `  }`,
        `}`,
      ]);
    },
  },
  {
    id: "stream_loader",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `Future<List<int>> collect(Stream<int> source, int limit) async {`,
        `  final out = <int>[];`,
        `  await for (final value in source) {`,
        `    if (value <= limit) out.add(value);`,
        `    if (out.length >= ${fn.stepLimit * 3}) break;`,
        `  }`,
        `  return out;`,
        `}`,
      ]);
    },
  },
  {
    id: "sealed_state",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `sealed class ${entity}State {}`,
        `final class Loading extends ${entity}State {}`,
        `final class Loaded extends ${entity}State {`,
        `  Loaded(this.count);`,
        `  final int count;`,
        `}`,
        `final class Failure extends ${entity}State {`,
        `  Failure(this.message);`,
        `  final String message;`,
        `}`,
      ]);
    },
  },
  {
    id: "immutable_model",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `class ${entity} {`,
        `  const ${entity}({required this.label, required this.limit});`,
        `  final String label;`,
        `  final ${mapType("dart", fn.numericField.type)} limit;`,
        `  bool get isValid => label.isNotEmpty && limit > 0;`,
        `}`,
      ]);
    },
  },
  {
    id: "async_client",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `Future<String> fetchStatus(String baseUrl) async {`,
        `  final uri = Uri.parse('$baseUrl/api/${slug}');`,
        `  if (!uri.hasScheme) return 'invalid';`,
        `  return uri.toString();`,
        `}`,
      ]);
    },
  },
];

const ELIXIR_ARCHETYPES: Archetype[] = [
  {
    id: "pipe_module",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toSnake(mod.collectionWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `defmodule ${entity}Pipe do`,
        `  def select(${col}, limit \\\\ ${fn.threshold}) do`,
        `    ${col}`,
        `    |> Enum.reject(& &1.muted)`,
        `    |> Enum.filter(&(&1.value <= limit))`,
        `    |> Enum.sort_by(& &1.value, :desc)`,
        `  end`,
        `end`,
      ]);
    },
  },
  {
    id: "genserver",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `defmodule ${entity}Server do`,
        `  use GenServer`,
        `  def init(state), do: {:ok, state}`,
        `  def handle_call(:count, _from, items) do`,
        `    {:reply, length(items), items}`,
        `  end`,
        `  def handle_cast({:push, item}, items) do`,
        `    {:noreply, [item | items]}`,
        `  end`,
        `end`,
      ]);
    },
  },
  {
    id: "struct_guard",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `defmodule ${entity} do`,
        `  defstruct [:name, :value, muted: false]`,
        `  def valid?(%__MODULE__{value: v, muted: false}) when v <= ${fn.threshold}, do: true`,
        `  def valid?(_), do: false`,
        `end`,
      ]);
    },
  },
  {
    id: "with_chain",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `def process(input) do`,
        `  with {:ok, raw} <- validate(input),`,
        `       {:ok, num} <- clamp(raw, ${fn.threshold}) do`,
        `    {:ok, %{status: "${fn.statusOk}", value: num}}`,
        `  else`,
        `    {:error, reason} -> {:error, reason}`,
        `  end`,
        `end`,
      ]);
    },
  },
  {
    id: "exunit_test",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const t = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `defmodule ${entity}Test do`,
        `  use ExUnit.Case, async: true`,
        `  test "filters items under limit" do`,
        `    assert Enum.filter([2, ${t}, ${t + 5}], &(&1 <= ${t})) == [2, ${t}]`,
        `  end`,
        `end`,
      ]);
    },
  },
];

const SCALA_ARCHETYPES: Archetype[] = [
  {
    id: "case_either",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `final case class ${entity}(name: String, value: Int, muted: Boolean)`,
        `def select(${col}: List[${entity}], limit: Int = ${fn.threshold}): Either[String, List[${entity}]] =`,
        `  if ${col}.isEmpty then Left("${fn.errorMsg}")`,
        `  else Right(${col}.filter(x => !x.muted && x.value <= limit))`,
      ]);
    },
  },
  {
    id: "enum_match",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const s = mod.pack.statuses;
      return clampToTargetLines([
        `enum ${entity}Status:`,
        `  case ${toPascal([s[0]!])}, ${toPascal([s[1]!])}, ${toPascal([s[2]!])}`,
        ``,
        `def describe(s: ${entity}Status): String = s match`,
        `  case ${entity}Status.${toPascal([s[0]!])} => "ready"`,
        `  case ${entity}Status.${toPascal([s[1]!])} => "active"`,
        `  case _ => "pending"`,
      ]);
    },
  },
  {
    id: "trait_service",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `trait ${entity}Repo:`,
        `  def find(id: String): Option[String]`,
        `  def save(id: String, value: String): Boolean`,
      ]);
    },
  },
  {
    id: "for_comprehension",
    emit() {
      return clampToTargetLines([
        `def combine(a: Option[Int], b: Option[Int]): Option[Int] =`,
        `  for`,
        `    x <- a`,
        `    y <- b`,
        `    if x + y > 0`,
        `  yield x + y`,
      ]);
    },
  },
  {
    id: "future_pipe",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `def loadBounded(id: String)(using ExecutionContext): Future[Int] =`,
        `  Future(id.length).map(_.min(${fn.threshold}))`,
      ]);
    },
  },
];

const LUA_ARCHETYPES: Archetype[] = [
  {
    id: "neovim_plugin",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `local M = {}`,
        `function M.setup(opts)`,
        `  M.config = vim.tbl_deep_extend("force", {`,
        `    limit = ${fn.threshold},`,
        `    enabled = true,`,
        `  }, opts or {})`,
        `  return M.config`,
        `end`,
        `return M`,
      ]);
    },
  },
  {
    id: "metatable_class",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `local ${entity} = {}`,
        `${entity}.__index = ${entity}`,
        `function ${entity}.new(limit)`,
        `  return setmetatable({ limit = limit or ${mod.functions[0]!.threshold}, items = {} }, ${entity})`,
        `end`,
        `function ${entity}:count()`,
        `  return #self.items`,
        `end`,
      ]);
    },
  },
  {
    id: "table_filter",
    emit(mod) {
      const col = toSnake(mod.collectionWords);
      return clampToTargetLines([
        `local function keep_valid(${col}, limit)`,
        `  local out = {}`,
        `  for _, item in ipairs(${col}) do`,
        `    if not item.muted and item.value <= limit then`,
        `      out[#out + 1] = item`,
        `    end`,
        `  end`,
        `  return out`,
        `end`,
      ]);
    },
  },
  {
    id: "coroutine_iter",
    emit(mod) {
      return clampToTargetLines([
        `local function range_gen(max)`,
        `  return coroutine.wrap(function()`,
        `    for i = 1, max or ${mod.functions[0]!.stepLimit} do`,
        `      coroutine.yield(i)`,
        `    end`,
        `  end)`,
        `end`,
      ]);
    },
  },
  {
    id: "config_dsl",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `return {`,
        `  pack = "${mod.pack.name}",`,
        `  limit = ${fn.threshold},`,
        `  status = "${fn.statusOk}",`,
        `  retries = ${fn.stepLimit},`,
        `}`,
      ]);
    },
  },
];

const HASKELL_ARCHETYPES: Archetype[] = [
  {
    id: "algebraic_data",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `data ${entity} = ${entity}`,
        `  { label :: String`,
        `  , score :: Int`,
        `  , muted :: Bool`,
        `  } deriving (Show, Eq)`,
      ]);
    },
  },
  {
    id: "monadic_either",
    emit(mod) {
      const fn = mod.functions[0]!;
      return clampToTargetLines([
        `validateLimit :: Int -> Either String Int`,
        `validateLimit n`,
        `  | n <= 0    = Left "${fn.errorMsg}"`,
        `  | n > ${fn.threshold}  = Right ${fn.threshold}`,
        `  | otherwise = Right n`,
      ]);
    },
  },
  {
    id: "typeclass_inst",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `class Bounded a where`,
        `  within :: Int -> a -> Bool`,
        ``,
        `instance Bounded Int where`,
        `  within limit x = x >= 0 && x <= limit -- ${entity}`,
      ]);
    },
  },
  {
    id: "recursive_fold",
    emit() {
      return clampToTargetLines([
        `sumValid :: Int -> [Int] -> Int`,
        `sumValid limit = foldr step 0`,
        `  where`,
        `    step x acc`,
        `      | x > 0 && x <= limit = x + acc`,
        `      | otherwise           = acc`,
      ]);
    },
  },
  {
    id: "io_pipeline",
    emit(mod) {
      return clampToTargetLines([
        `main :: IO ()`,
        `main = do`,
        `  input <- getLine`,
        `  let trimmed = take ${mod.functions[0]!.threshold} input`,
        `  putStrLn ("${mod.pack.name}: " ++ trimmed)`,
      ]);
    },
  },
];

function runPack(list: Archetype[], mod: ProceduralModule, salt: number): ArchetypeResult {
  const rng = createRng(mod.seed ^ salt);
  const arch = pickArchetype(rng, list, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export const emitJavaPack = (m: ProceduralModule) => runPack(JAVA_ARCHETYPES, m, 0x1a0a);
export const emitCSharpPack = (m: ProceduralModule) => runPack(CSHARP_ARCHETYPES, m, 0x2a0a);
export const emitPhpPack = (m: ProceduralModule) => runPack(PHP_ARCHETYPES, m, 0x3a0a);
export const emitRubyPack = (m: ProceduralModule) => runPack(RUBY_ARCHETYPES, m, 0x4a0a);
export const emitSwiftPack = (m: ProceduralModule) => runPack(SWIFT_ARCHETYPES, m, 0x5a0a);
export const emitKotlinPack = (m: ProceduralModule) => runPack(KOTLIN_ARCHETYPES, m, 0x6a0a);
export const emitDartPack = (m: ProceduralModule) => runPack(DART_ARCHETYPES, m, 0xd477);
export const emitElixirPack = (m: ProceduralModule) => runPack(ELIXIR_ARCHETYPES, m, 0xe11c);
export const emitScalaPack = (m: ProceduralModule) => runPack(SCALA_ARCHETYPES, m, 0x5ca1);
export const emitLuaPack = (m: ProceduralModule) => runPack(LUA_ARCHETYPES, m, 0x10a0);
export const emitHaskellPack = (m: ProceduralModule) => runPack(HASKELL_ARCHETYPES, m, 0x45a1);
