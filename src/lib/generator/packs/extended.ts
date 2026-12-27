import { createRng } from "../prng";
import { toCamel, toKebab, toPascal, toSnake } from "../vocab";
import type { ProceduralModule } from "../ast";
import { clampToTargetLines, pickArchetype, type Archetype, type ArchetypeResult } from "./shared";

// ---------------------------------------------------------------------------
// R
// ---------------------------------------------------------------------------
const R_ARCHETYPES: Archetype[] = [
  {
    id: "r_dplyr_pipeline",
    emit(mod, rng) {
      const tbl = toSnake(mod.collectionWords);
      const col = toSnake(mod.functions[0]!.numericField.words);
      const groupCol = toSnake(mod.fields[0]?.words ?? ["status"]);
      const limit = mod.functions[0]!.threshold;
      const fnName = `summarize_${toSnake(mod.entityWords)}`;
      return clampToTargetLines([
        `library(dplyr)`,
        `${fnName} <- function(${tbl}, limit = ${limit}) {`,
        `  ${tbl} %>%`,
        `    filter(!is.na(${col}), ${col} <= limit) %>%`,
        `    group_by(${groupCol}) %>%`,
        `    summarise(`,
        `      total = n(),`,
        `      mean_val = round(mean(${col}), 2),`,
        `      peak = max(${col}),`,
        `      .groups = "drop"`,
        `    ) %>%`,
        `    arrange(desc(${rng.pick(["total", "mean_val", "peak"])}))`,
        `}`,
      ]);
    },
  },
  {
    id: "r_vector_stats",
    emit(mod) {
      const col = toSnake(mod.collectionWords);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `normalize_${toSnake(mod.entityWords)} <- function(values, cap = ${limit}) {`,
        `  clean <- values[is.finite(values) & values >= 0]`,
        `  if (length(clean) == 0) {`,
        `    return(list(count = 0L, mean = 0, clipped = numeric(0)))`,
        `  }`,
        `  bounded <- pmin(clean, cap)`,
        `  center <- mean(bounded)`,
        `  spread <- stats::sd(bounded)`,
        `  z_scores <- if (!is.na(spread) && spread > 0) (bounded - center) / spread else rep(0, length(bounded))`,
        `  list(count = length(${col}), mean = round(center, 3), z = z_scores)`,
        `}`,
      ]);
    },
  },
  {
    id: "r_s3_class",
    emit(mod) {
      const entity = toSnake(mod.entityWords);
      const f1 = toSnake(mod.fields[0]?.words ?? ["id"]);
      const f2 = toSnake(mod.functions[0]!.numericField.words);
      return clampToTargetLines([
        `new_${entity} <- function(${f1}, ${f2} = 0) {`,
        `  stopifnot(is.character(${f1}), length(${f1}) == 1L)`,
        `  structure(`,
        `    list(${f1} = ${f1}, ${f2} = as.numeric(${f2}), active = TRUE),`,
        `    class = "${entity}"`,
        `  )`,
        `}`,
        `print.${entity} <- function(x, ...) {`,
        `  cat(sprintf("<${entity} %s: %.2f>\\n", x$${f1}, x$${f2}))`,
        `  invisible(x)`,
        `}`,
      ]);
    },
  },
  {
    id: "r_apply_batch",
    emit(mod, rng) {
      const items = toSnake(mod.collectionWords);
      const threshold = mod.functions[0]!.threshold;
      const metric = rng.pick(["sum", "mean", "median"]);
      return clampToTargetLines([
        `score_${items} <- function(batches, threshold = ${threshold}) {`,
        `  vapply(batches, function(entry) {`,
        `    vals <- as.numeric(entry$samples)`,
        `    vals <- vals[!is.na(vals)]`,
        `    if (length(vals) == 0L) return(0)`,
        `    min(${metric}(vals), threshold)`,
        `  }, FUN.VALUE = numeric(1))`,
        `}`,
      ]);
    },
  },
  {
    id: "r_ggplot_chart",
    emit(mod) {
      const tbl = toSnake(mod.collectionWords);
      const col = toSnake(mod.functions[0]!.numericField.words);
      const grp = toSnake(mod.fields[0]?.words ?? ["status"]);
      return clampToTargetLines([
        `library(ggplot2)`,
        `plot_${tbl} <- function(df) {`,
        `  ggplot(df, aes(x = ${grp}, y = ${col}, fill = ${grp})) +`,
        `    geom_boxplot(alpha = 0.75, outlier.shape = 16) +`,
        `    labs(title = "${toPascal(mod.entityWords)} Distribution", x = "${grp}", y = "${col}") +`,
        `    theme_minimal(base_size = 12)`,
        `}`,
      ]);
    },
  },
  {
    id: "r_linear_model",
    emit(mod) {
      const name = toSnake(mod.entityWords);
      const y = toSnake(mod.functions[0]!.numericField.words);
      return clampToTargetLines([
        `fit_${name} <- function(frame, train_ratio = 0.8) {`,
        `  set.seed(${mod.seed % 997})`,
        `  idx <- sample(seq_len(nrow(frame)), size = floor(train_ratio * nrow(frame)))`,
        `  model <- lm(${y} ~ ., data = frame[idx, , drop = FALSE])`,
        `  preds <- predict(model, newdata = frame[-idx, , drop = FALSE])`,
        `  list(rmse = sqrt(mean((frame[-idx, "${y}"] - preds)^2)), model = model)`,
        `}`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Julia
// ---------------------------------------------------------------------------
const JULIA_ARCHETYPES: Archetype[] = [
  {
    id: "julia_struct_dispatch",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const f1 = toSnake(mod.fields[0]?.words ?? ["id"]);
      const numField = toSnake(mod.functions[0]!.numericField.words);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `struct ${entity}`,
        `    ${f1}::String`,
        `    ${numField}::Float64`,
        `    active::Bool`,
        `end`,
        ``,
        `function validate(item::${entity}; limit::Float64 = ${limit}.0)::Bool`,
        `    return item.active && 0.0 <= item.${numField} <= limit`,
        `end`,
        ``,
        `summarize(items::Vector{${entity}}) = count(validate, items)`,
      ]);
    },
  },
  {
    id: "julia_broadcast_stats",
    emit(mod) {
      const fnName = `normalize_${toSnake(mod.collectionWords)}`;
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `function ${fnName}(values::AbstractVector{<:Real}; cap::Float64 = ${limit}.0)`,
        `    clean = filter(x -> isfinite(x) && x >= 0, values)`,
        `    isempty(clean) && return Float64[]`,
        `    clipped = clamp.(Float64.(clean), 0.0, cap)`,
        `    peak = maximum(clipped)`,
        `    return peak == 0.0 ? clipped : clipped ./ peak`,
        `end`,
      ]);
    },
  },
  {
    id: "julia_dict_agg",
    emit(mod) {
      const fnName = `group_${toSnake(mod.entityWords)}`;
      const key = toSnake(mod.fields[0]?.words ?? ["status"]);
      return clampToTargetLines([
        `function ${fnName}(records::Vector{Dict{String, Any}})::Dict{String, Int}`,
        `    counts = Dict{String, Int}()`,
        `    for row in records`,
        `        label = String(get(row, "${key}", "unknown"))`,
        `        counts[label] = get(counts, label, 0) + 1`,
        `    end`,
        `    return counts`,
        `end`,
      ]);
    },
  },
  {
    id: "julia_task_channel",
    emit(mod) {
      const fnName = `run_${toSnake(mod.entityWords)}_pool`;
      const cap = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `function ${fnName}(jobs::Vector{Int}; limit::Int = ${cap})`,
        `    results = Channel{Tuple{Int, Bool}}(length(jobs))`,
        `    @sync for job in jobs`,
        `        @async put!(results, (job, job <= limit))`,
        `    end`,
        `    close(results)`,
        `    return collect(results)`,
        `end`,
      ]);
    },
  },
  {
    id: "julia_multiple_dispatch",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = toSnake(mod.functions[0]!.verbWords);
      return clampToTargetLines([
        `abstract type Abstract${entity} end`,
        `struct Local${entity} <: Abstract${entity}; weight::Float64; end`,
        `struct Remote${entity} <: Abstract${entity}; weight::Float64; latency::Float64; end`,
        ``,
        `${fn}_cost(x::Local${entity}) = x.weight`,
        `${fn}_cost(x::Remote${entity}) = x.weight + 0.05 * x.latency`,
      ]);
    },
  },
  {
    id: "julia_matrix_norm",
    emit(mod) {
      const fn = `scale_${toSnake(mod.entityWords)}`;
      return clampToTargetLines([
        `function ${fn}(mat::Matrix{Float64})`,
        `    rows, cols = size(mat)`,
        `    out = similar(mat)`,
        `    for j in 1:cols`,
        `        col = @view mat[:, j]`,
        `        denom = max(norm(col), eps(Float64))`,
        `        out[:, j] .= col ./ denom`,
        `    end`,
        `    return (rows, out)`,
        `end`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// OCaml
// ---------------------------------------------------------------------------
const OCAML_ARCHETYPES: Archetype[] = [
  {
    id: "ocaml_record_pipeline",
    emit(mod) {
      const entity = toSnake(mod.entityWords);
      const col = toSnake(mod.collectionWords);
      const num = toSnake(mod.functions[0]!.numericField.words);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `type ${entity} = {`,
        `  id : string;`,
        `  ${num} : int;`,
        `  active : bool;`,
        `}`,
        ``,
        `let active_total (${col} : ${entity} list) : int =`,
        `  ${col}`,
        `  |> List.filter (fun item -> item.active && item.${num} <= ${limit})`,
        `  |> List.fold_left (fun acc item -> acc + item.${num}) 0`,
      ]);
    },
  },
  {
    id: "ocaml_variant_match",
    emit(mod) {
      const statusOk = toPascal([mod.functions[0]!.statusOk]);
      const entity = toSnake(mod.entityWords);
      return clampToTargetLines([
        `type state =`,
        `  | Pending`,
        `  | ${statusOk} of int`,
        `  | Failed of string`,
        ``,
        `let describe_${entity} = function`,
        `  | Pending -> "waiting"`,
        `  | ${statusOk} n when n > 0 -> Printf.sprintf "ok:%d" n`,
        `  | ${statusOk} _ -> "empty"`,
        `  | Failed msg -> "error:" ^ msg`,
      ]);
    },
  },
  {
    id: "ocaml_option_parse",
    emit(mod) {
      const limit = mod.functions[0]!.threshold;
      const fn = `clamp_${toSnake(mod.functions[0]!.numericField.words)}`;
      return clampToTargetLines([
        `let ${fn} ?(max_val = ${limit}) (raw : string) : (int, string) result =`,
        `  match int_of_string_opt (String.trim raw) with`,
        `  | None -> Error "invalid integer"`,
        `  | Some n when n < 0 -> Error "negative value"`,
        `  | Some n -> Ok (min n max_val)`,
      ]);
    },
  },
  {
    id: "ocaml_module_sig",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toSnake(mod.collectionWords);
      return clampToTargetLines([
        `module type ${entity.toUpperCase()}_STORE = sig`,
        `  type t`,
        `  val empty : t`,
        `  val add : string -> int -> t -> t`,
        `  val find_opt : string -> t -> int option`,
        `end`,
        ``,
        `let count_${col} xs =`,
        `  List.fold_left (fun acc (_, v) -> acc + v) 0 xs`,
      ]);
    },
  },
  {
    id: "ocaml_recursive_tree",
    emit(mod) {
      const entity = toSnake(mod.entityWords);
      return clampToTargetLines([
        `type 'a ${entity}_tree =`,
        `  | Leaf`,
        `  | Node of 'a ${entity}_tree * 'a * 'a ${entity}_tree`,
        ``,
        `let rec depth = function`,
        `  | Leaf -> 0`,
        `  | Node (l, _, r) -> 1 + max (depth l) (depth r)`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// F#
// ---------------------------------------------------------------------------
const FSHARP_ARCHETYPES: Archetype[] = [
  {
    id: "fsharp_record_pipe",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const num = toPascal(mod.functions[0]!.numericField.words);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `type ${entity} = {`,
        `    Id: string`,
        `    ${num}: int`,
        `    Active: bool`,
        `}`,
        ``,
        `let activeScores (${col}: ${entity} list) =`,
        `    ${col}`,
        `    |> List.filter (fun x -> x.Active && x.${num} <= ${limit})`,
        `    |> List.sortByDescending (fun x -> x.${num})`,
        `    |> List.map (fun x -> x.Id, x.${num})`,
      ]);
    },
  },
  {
    id: "fsharp_du_match",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const ok = toPascal([mod.functions[0]!.statusOk]);
      return clampToTargetLines([
        `type ${entity}Result =`,
        `    | ${ok} of count: int`,
        `    | Empty`,
        `    | Failed of reason: string`,
        ``,
        `let formatOutcome outcome =`,
        `    match outcome with`,
        `    | ${ok} n when n > 0 -> $"processed {n} items"`,
        `    | ${ok} _ | Empty -> "nothing to report"`,
        `    | Failed reason -> $"error: {reason}"`,
      ]);
    },
  },
  {
    id: "fsharp_async_batch",
    emit(mod) {
      const fn = `load${toPascal(mod.entityWords)}`;
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `let ${fn} (ids: string list) =`,
        `    async {`,
        `        let bounded = ids |> List.truncate ${limit}`,
        `        let results =`,
        `            bounded`,
        `            |> List.map (fun id -> id.Trim().ToLowerInvariant())`,
        `            |> List.filter (fun id -> id.Length > 0)`,
        `        return results`,
        `    }`,
      ]);
    },
  },
  {
    id: "fsharp_seq_unfold",
    emit(mod) {
      const fn = `generate${toPascal(mod.entityWords)}Window`;
      const cap = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `let ${fn} start step =`,
        `    start`,
        `    |> Seq.unfold (fun state ->`,
        `        if state > ${cap} then None`,
        `        else Some (state, state + step))`,
        `    |> Seq.toList`,
      ]);
    },
  },
  {
    id: "fsharp_active_pattern",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `let (|Low|High|) value =`,
        `    if value <= ${limit} then Low value else High (value - ${limit})`,
        ``,
        `let classify${entity} n =`,
        `    match n with`,
        `    | Low v -> $"within:{v}"`,
        `    | High over -> $"over:{over}"`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Clojure
// ---------------------------------------------------------------------------
const CLOJURE_ARCHETYPES: Archetype[] = [
  {
    id: "clj_thread_last",
    emit(mod) {
      const col = toKebab(mod.collectionWords);
      const num = toKebab(mod.functions[0]!.numericField.words);
      const limit = mod.functions[0]!.threshold;
      const fnName = `active-${toKebab(mod.entityWords)}-stats`;
      return clampToTargetLines([
        `(defn ${fnName}`,
        `  [${col} & {:keys [limit] :or {limit ${limit}}}]`,
        `  (let [valid (->> ${col}`,
        `                   (filter :active?)`,
        `                   (filter #(<= (:${num} % 0) limit)))]`,
        `    {:count (count valid)`,
        `     :total (reduce + 0 (map :${num} valid))`,
        `     :ids   (mapv :id valid)}))`,
      ]);
    },
  },
  {
    id: "clj_cond_router",
    emit(mod) {
      const entity = toKebab(mod.entityWords);
      const ok = toKebab([mod.functions[0]!.statusOk]);
      return clampToTargetLines([
        `(defn handle-${entity}`,
        `  [{:keys [status payload] :as event}]`,
        `  (cond`,
        `    (nil? event)          {:status :error :reason "missing event"}`,
        `    (= status :${ok})     {:status :ok :items (vec payload)}`,
        `    (= status :pending)   {:status :retry :after-ms 250}`,
        `    :else                 {:status :ignored :seen status}))`,
      ]);
    },
  },
  {
    id: "clj_group_rollup",
    emit(mod) {
      const key = toKebab(mod.fields[0]?.words ?? ["status"]);
      const fn = `count-by-${key}`;
      return clampToTargetLines([
        `(defn ${fn}`,
        `  [records]`,
        `  (->> records`,
        `       (group-by :${key})`,
        `       (reduce-kv (fn [acc k xs]`,
        `                    (assoc acc k (count xs)))`,
        `                  {})))`,
      ]);
    },
  },
  {
    id: "clj_atom_cache",
    emit(mod) {
      const name = toKebab(mod.entityWords);
      return clampToTargetLines([
        `(defonce ${name}-cache (atom {}))`,
        ``,
        `(defn cache-${name}!`,
        `  [k v]`,
        `  (swap! ${name}-cache assoc k {:value v :ts (System/currentTimeMillis)})`,
        `  (get-in @${name}-cache [k :value]))`,
      ]);
    },
  },
  {
    id: "clj_transducer",
    emit(mod) {
      const name = toKebab(mod.collectionWords);
      const num = toKebab(mod.functions[0]!.numericField.words);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `(def ${name}-xf`,
        `  (comp`,
        `    (filter :active)`,
        `    (map :${num})`,
        `    (filter #(<= % ${limit}))))`,
        ``,
        `(defn total-${name} [coll]`,
        `  (transduce ${name}-xf + 0 coll))`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Perl
// ---------------------------------------------------------------------------
const PERL_ARCHETYPES: Archetype[] = [
  {
    id: "perl_hash_filter",
    emit(mod) {
      const col = toSnake(mod.collectionWords);
      const num = toSnake(mod.functions[0]!.numericField.words);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `use strict;`,
        `use warnings;`,
        ``,
        `sub filter_${col} {`,
        `    my ($items, $limit) = @_;`,
        `    $limit //= ${limit};`,
        `    my @matched = grep {`,
        `        $_->{active} && ($_->{${num}} // 0) <= $limit`,
        `    } @$items;`,
        `    return \\@matched;`,
        `}`,
      ]);
    },
  },
  {
    id: "perl_regex_parse",
    emit(mod) {
      const entity = toSnake(mod.entityWords);
      const key = toSnake(mod.fields[0]?.words ?? ["name"]);
      return clampToTargetLines([
        `sub parse_${entity}_line {`,
        `    my ($line) = @_;`,
        `    chomp $line;`,
        `    if ($line =~ /^\\s*([a-zA-Z0-9_-]+)\\s*=\\s*(.+)\\s*$/) {`,
        `        return { ${key} => lc($1), value => $2 };`,
        `    }`,
        `    return undef;`,
        `}`,
      ]);
    },
  },
  {
    id: "perl_counts_map",
    emit(mod) {
      const col = toSnake(mod.collectionWords);
      const ok = toSnake([mod.functions[0]!.statusOk]);
      return clampToTargetLines([
        `sub tally_${col} {`,
        `    my ($rows) = @_;`,
        `    my %counts = (${ok} => 0, skipped => 0);`,
        `    for my $row (@$rows) {`,
        `        my $status = $row->{status} // 'skipped';`,
        `        $counts{$status}++;`,
        `    }`,
        `    return \\%counts;`,
        `}`,
      ]);
    },
  },
  {
    id: "perl_file_slurp",
    emit(mod) {
      const fn = `read_${toSnake(mod.entityWords)}_log`;
      return clampToTargetLines([
        `sub ${fn} {`,
        `    my ($path) = @_;`,
        `    open my $fh, '<:encoding(UTF-8)', $path or die "Cannot open $path: $!";`,
        `    my @errors = grep { /ERROR|WARN/ } <$fh>;`,
        `    close $fh;`,
        `    chomp @errors;`,
        `    return @errors;`,
        `}`,
      ]);
    },
  },
  {
    id: "perl_oop_bless",
    emit(mod) {
      const pkg = toPascal(mod.entityWords);
      const lim = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `package ${pkg}::Guard;`,
        `sub new {`,
        `    my ($class, %args) = @_;`,
        `    return bless { limit => $args{limit} // ${lim}, count => 0 }, $class;`,
        `}`,
        `sub tick {`,
        `    my ($self) = @_;`,
        `    return ++$self->{count} <= $self->{limit};`,
        `}`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Groovy
// ---------------------------------------------------------------------------
const GROOVY_ARCHETYPES: Archetype[] = [
  {
    id: "groovy_collection_pipe",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const num = toCamel(mod.functions[0]!.numericField.words);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `Map<String, Object> summarize${entity}(List<Map> ${col}, int limit = ${limit}) {`,
        `    def valid = ${col}.findAll { it?.active && (it.${num} ?: 0) <= limit }`,
        `    def total = valid.sum { it.${num} ?: 0 } ?: 0`,
        `    return [`,
        `        count: valid.size(),`,
        `        total: total,`,
        `        names: valid.collect { it.id?.toString()?.trim() }.findAll()`,
        `    ]`,
        `}`,
      ]);
    },
  },
  {
    id: "groovy_gradle_task",
    emit(mod) {
      const name = toCamel(mod.entityWords);
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `tasks.register('${name}Check') {`,
        `    group = 'verification'`,
        `    description = 'Validates ${slug} configuration artifacts'`,
        `    def targetDir = layout.buildDirectory.dir('${slug}')`,
        `    inputs.dir(file('config/${slug}'))`,
        `    outputs.dir(targetDir)`,
        `    doLast {`,
        `        logger.lifecycle("Verified ${slug} -> \${targetDir.get()}")`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "groovy_closure_retry",
    emit(mod) {
      const limit = Math.min(5, Math.max(2, mod.functions[0]!.threshold % 5));
      return clampToTargetLines([
        `def withRetry(int maxAttempts = ${limit}, Closure action) {`,
        `    Throwable lastError = null`,
        `    for (int attempt = 1; attempt <= maxAttempts; attempt++) {`,
        `        try {`,
        `            return action.call(attempt)`,
        `        } catch (Throwable err) {`,
        `            lastError = err`,
        `        }`,
        `    }`,
        `    throw lastError`,
        `}`,
      ]);
    },
  },
  {
    id: "groovy_json_slurper",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const num = toCamel(mod.functions[0]!.numericField.words);
      return clampToTargetLines([
        `import groovy.json.JsonSlurper`,
        ``,
        `def parse${entity}Payload(String raw) {`,
        `    def data = new JsonSlurper().parseText(raw) as Map`,
        `    def items = (data.items ?: []) as List<Map>`,
        `    return items.sort { a, b -> (b.${num} ?: 0) <=> (a.${num} ?: 0) }`,
        `}`,
      ]);
    },
  },
  {
    id: "groovy_jenkins_stage",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `pipeline {`,
        `    agent any`,
        `    stages {`,
        `        stage('Build ${slug}') {`,
        `            steps {`,
        `                sh 'npm ci && npm run build'`,
        `            }`,
        `        }`,
        `        stage('Verify') {`,
        `            steps { sh 'npm test -- --run' }`,
        `        }`,
        `    }`,
        `}`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Solidity
// ---------------------------------------------------------------------------
const SOLIDITY_ARCHETYPES: Archetype[] = [
  {
    id: "sol_vault_contract",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `// SPDX-License-Identifier: MIT`,
        `pragma solidity ^0.8.24;`,
        ``,
        `contract ${entity}Vault {`,
        `    mapping(address => uint256) public balances;`,
        `    uint256 public immutable maxDeposit = ${limit} ether;`,
        ``,
        `    event Deposited(address indexed sender, uint256 amount);`,
        ``,
        `    function deposit() external payable {`,
        `        require(msg.value > 0 && msg.value <= maxDeposit, "invalid amount");`,
        `        balances[msg.sender] += msg.value;`,
        `        emit Deposited(msg.sender, msg.value);`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "sol_registry_struct",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const field = toCamel(mod.functions[0]!.numericField.words);
      return clampToTargetLines([
        `// SPDX-License-Identifier: MIT`,
        `pragma solidity ^0.8.24;`,
        ``,
        `contract ${entity}Registry {`,
        `    struct Entry {`,
        `        address owner;`,
        `        uint256 ${field};`,
        `        bool active;`,
        `    }`,
        `    mapping(bytes32 => Entry) public entries;`,
        ``,
        `    function register(bytes32 id, uint256 ${field}) external {`,
        `        require(entries[id].owner == address(0), "exists");`,
        `        entries[id] = Entry({ owner: msg.sender, ${field}: ${field}, active: true });`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "sol_ownable_guard",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `// SPDX-License-Identifier: MIT`,
        `pragma solidity ^0.8.24;`,
        ``,
        `error Unauthorized();`,
        ``,
        `abstract contract ${entity}Guard {`,
        `    address public owner;`,
        ``,
        `    modifier onlyOwner() {`,
        `        if (msg.sender != owner) revert Unauthorized();`,
        `        _;`,
        `    }`,
        ``,
        `    constructor(address initialOwner) {`,
        `        owner = initialOwner;`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "sol_erc20_transfer",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `contract ${entity}Token {`,
        `    mapping(address => uint256) public balanceOf;`,
        `    event Transfer(address indexed from, address indexed to, uint256 amount);`,
        ``,
        `    function transfer(address to, uint256 amount) external returns (bool) {`,
        `        require(to != address(0) && balanceOf[msg.sender] >= amount, "invalid");`,
        `        balanceOf[msg.sender] -= amount;`,
        `        balanceOf[to] += amount;`,
        `        emit Transfer(msg.sender, to, amount);`,
        `        return true;`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "sol_merkle_vote",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      return clampToTargetLines([
        `contract ${entity}Votes {`,
        `    mapping(uint256 => uint256) public tallies;`,
        `    mapping(uint256 => mapping(address => bool)) public voted;`,
        ``,
        `    function cast(uint256 proposalId) external {`,
        `        require(!voted[proposalId][msg.sender], "already voted");`,
        `        voted[proposalId][msg.sender] = true;`,
        `        tallies[proposalId] += 1;`,
        `    }`,
        `}`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Dockerfile
// ---------------------------------------------------------------------------
const DOCKERFILE_ARCHETYPES: Archetype[] = [
  {
    id: "docker_node_multistage",
    emit(mod, rng) {
      const app = toKebab(mod.entityWords);
      const port = rng.pick([3000, 4000, 8080]);
      return clampToTargetLines([
        `FROM node:22-alpine AS builder`,
        `WORKDIR /app`,
        `COPY package.json package-lock.json ./`,
        `RUN npm ci --no-audit --no-fund`,
        `COPY . .`,
        `RUN npm run build`,
        ``,
        `FROM node:22-alpine AS runner`,
        `WORKDIR /app`,
        `ENV NODE_ENV=production APP_NAME=${app}`,
        `COPY --from=builder /app/dist ./dist`,
        `USER node`,
        `EXPOSE ${port}`,
        `CMD ["node", "dist/server.js"]`,
      ]);
    },
  },
  {
    id: "docker_go_distroless",
    emit(mod) {
      const bin = toKebab(mod.entityWords);
      return clampToTargetLines([
        `FROM golang:1.24-alpine AS build`,
        `WORKDIR /src`,
        `COPY go.mod go.sum ./`,
        `RUN go mod download`,
        `COPY . .`,
        `RUN CGO_ENABLED=0 go build -o /out/${bin} ./cmd/${bin}`,
        ``,
        `FROM gcr.io/distroless/static-debian12`,
        `COPY --from=build /out/${bin} /${bin}`,
        `EXPOSE 8080`,
        `ENTRYPOINT ["/${bin}"]`,
      ]);
    },
  },
  {
    id: "docker_python_slim",
    emit(mod) {
      const pkg = toSnake(mod.entityWords);
      return clampToTargetLines([
        `FROM python:3.13-slim`,
        `ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1`,
        `WORKDIR /app`,
        `COPY requirements.txt .`,
        `RUN pip install --no-cache-dir -r requirements.txt`,
        `COPY ${pkg}/ ./${pkg}/`,
        `HEALTHCHECK --interval=30s CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"`,
        `CMD ["uvicorn", "${pkg}.main:app", "--host", "0.0.0.0", "--port", "8000"]`,
      ]);
    },
  },
  {
    id: "docker_rust_chef",
    emit(mod) {
      const bin = toKebab(mod.entityWords);
      return clampToTargetLines([
        `FROM lukemathwalker/cargo-chef:latest-rust-1.85 AS chef`,
        `WORKDIR /app`,
        `FROM chef AS planner`,
        `COPY . .`,
        `RUN cargo chef prepare --recipe-path recipe.json`,
        `FROM chef AS builder`,
        `COPY --from=planner /app/recipe.json recipe.json`,
        `RUN cargo chef cook --release --recipe-path recipe.json`,
        `COPY . .`,
        `RUN cargo build --release --bin ${bin}`,
        `FROM debian:bookworm-slim`,
        `COPY --from=builder /app/target/release/${bin} /usr/local/bin/${bin}`,
        `ENTRYPOINT ["${bin}"]`,
      ]);
    },
  },
  {
    id: "docker_nginx_spa",
    emit(mod) {
      const app = toKebab(mod.entityWords);
      return clampToTargetLines([
        `FROM node:22-alpine AS build`,
        `WORKDIR /src`,
        `COPY package*.json ./`,
        `RUN npm ci`,
        `COPY . .`,
        `RUN npm run build`,
        `FROM nginx:1.27-alpine`,
        `LABEL org.opencontainers.image.title="${app}"`,
        `COPY --from=build /src/dist /usr/share/nginx/html`,
        `EXPOSE 80`,
        `CMD ["nginx", "-g", "daemon off;"]`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// Terraform (HCL)
// ---------------------------------------------------------------------------
const TERRAFORM_ARCHETYPES: Archetype[] = [
  {
    id: "tf_s3_bucket",
    emit(mod, rng) {
      const name = toSnake(mod.entityWords);
      const slug = toKebab(mod.entityWords);
      const env = rng.pick(["prod", "staging", "dev"]);
      return clampToTargetLines([
        `variable "environment" {`,
        `  type    = string`,
        `  default = "${env}"`,
        `}`,
        ``,
        `resource "aws_s3_bucket" "${name}" {`,
        `  bucket = "${slug}-\${var.environment}"`,
        `  tags = {`,
        `    service     = "${slug}"`,
        `    environment = var.environment`,
        `    managed_by  = "terraform"`,
        `  }`,
        `}`,
      ]);
    },
  },
  {
    id: "tf_cf_worker",
    emit(mod) {
      const name = toSnake(mod.entityWords);
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `resource "cloudflare_workers_script" "${name}" {`,
        `  account_id = var.cloudflare_account_id`,
        `  name       = "${slug}-edge"`,
        `  content    = file("\${path.module}/dist/worker.js")`,
        `  module     = true`,
        ``,
        `  plain_text_binding {`,
        `    name = "ENVIRONMENT"`,
        `    text = var.environment`,
        `  }`,
        `}`,
      ]);
    },
  },
  {
    id: "tf_locals_outputs",
    emit(mod) {
      const name = toSnake(mod.entityWords);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `locals {`,
        `  prefix     = "\${var.project}-${toKebab(mod.entityWords)}"`,
        `  max_nodes  = ${Math.max(2, limit % 16)}`,
        `  is_prod    = var.environment == "prod"`,
        `}`,
        ``,
        `output "${name}_endpoint" {`,
        `  description = "Public endpoint for ${name}"`,
        `  value       = "https://\${local.prefix}.example.com"`,
        `}`,
      ]);
    },
  },
  {
    id: "tf_dns_record",
    emit(mod) {
      const name = toSnake(mod.entityWords);
      const sub = toKebab(mod.entityWords);
      return clampToTargetLines([
        `resource "cloudflare_record" "${name}" {`,
        `  zone_id = var.zone_id`,
        `  name    = "${sub}"`,
        `  content = var.edge_target`,
        `  type    = "CNAME"`,
        `  proxied = true`,
        `  ttl     = 1`,
        `}`,
      ]);
    },
  },
  {
    id: "tf_module_vpc",
    emit(mod, rng) {
      const name = toSnake(mod.entityWords);
      const az = rng.pick(["us-east-1a", "eu-central-1a", "eu-west-1a"]);
      return clampToTargetLines([
        `module "${name}_net" {`,
        `  source  = "terraform-aws-modules/vpc/aws"`,
        `  version = "5.16.0"`,
        `  name    = "${toKebab(mod.entityWords)}-vpc"`,
        `  cidr    = "10.0.0.0/16"`,
        `  azs     = ["${az}"]`,
        `  enable_nat_gateway = false`,
        `}`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// TOML
// ---------------------------------------------------------------------------
const TOML_ARCHETYPES: Archetype[] = [
  {
    id: "toml_cargo_manifest",
    emit(mod) {
      const name = toKebab(mod.entityWords);
      return clampToTargetLines([
        `[package]`,
        `name = "${name}"`,
        `version = "1.2.0"`,
        `edition = "2024"`,
        `license = "MIT"`,
        ``,
        `[dependencies]`,
        `serde = { version = "1.0", features = ["derive"] }`,
        `tokio = { version = "1.43", features = ["full"] }`,
        ``,
        `[profile.release]`,
        `lto = true`,
        `opt-level = 3`,
      ]);
    },
  },
  {
    id: "toml_pyproject",
    emit(mod) {
      const name = toKebab(mod.entityWords);
      const pkg = toSnake(mod.entityWords);
      return clampToTargetLines([
        `[project]`,
        `name = "${name}"`,
        `version = "0.4.0"`,
        `requires-python = ">=3.11"`,
        `dependencies = ["httpx>=0.27", "pydantic>=2.9"]`,
        ``,
        `[tool.ruff]`,
        `line-length = 100`,
        `target-version = "py311"`,
        ``,
        `[tool.pytest.ini_options]`,
        `testpaths = ["tests", "${pkg}"]`,
      ]);
    },
  },
  {
    id: "toml_service_cfg",
    emit(mod, rng) {
      const name = toSnake(mod.entityWords);
      const port = rng.pick([3000, 5173, 8080]);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `[service]`,
        `name = "${name}"`,
        `host = "127.0.0.1"`,
        `port = ${port}`,
        `debug = false`,
        ``,
        `[limits]`,
        `max_connections = ${limit}`,
        `timeout_ms = 5000`,
        `allowed_origins = ["https://typer.codes"]`,
      ]);
    },
  },
  {
    id: "toml_wrangler_cfg",
    emit(mod) {
      const name = toKebab(mod.entityWords);
      return clampToTargetLines([
        `name = "${name}"`,
        `main = "src/index.ts"`,
        `compatibility_date = "2026-12-01"`,
        `compatibility_flags = ["nodejs_compat"]`,
        ``,
        `[[d1_databases]]`,
        `binding = "DB"`,
        `database_name = "${name}-db"`,
        ``,
        `[vars]`,
        `ENVIRONMENT = "production"`,
      ]);
    },
  },
  {
    id: "toml_ruff_lint",
    emit(mod) {
      const pkg = toSnake(mod.entityWords);
      return clampToTargetLines([
        `[tool.ruff.lint]`,
        `select = ["E", "F", "I", "UP", "B"]`,
        `ignore = ["E501"]`,
        ``,
        `[tool.mypy]`,
        `python_version = "3.13"`,
        `strict = true`,
        `packages = ["${pkg}"]`,
      ]);
    },
  },
];

// ---------------------------------------------------------------------------
// PowerShell
// ---------------------------------------------------------------------------
const POWERSHELL_ARCHETYPES: Archetype[] = [
  {
    id: "ps_cmdlet_filter",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const limit = mod.functions[0]!.threshold;
      return clampToTargetLines([
        `function Get-Active${entity} {`,
        `    [CmdletBinding()]`,
        `    param(`,
        `        [Parameter(Mandatory)]`,
        `        [string]$Path,`,
        `        [int]$Limit = ${limit}`,
        `    )`,
        `    Get-ChildItem -Path $Path -File |`,
        `        Where-Object { $_.Length -le ($Limit * 1KB) } |`,
        `        Sort-Object LastWriteTime -Descending |`,
        `        Select-Object Name, Length, LastWriteTime`,
        `}`,
      ]);
    },
  },
  {
    id: "ps_hashtable_report",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const ok = toPascal([mod.functions[0]!.statusOk]);
      return clampToTargetLines([
        `function Test-${entity}Health {`,
        `    param([string]$Endpoint = "https://typer.codes")`,
        `    try {`,
        `        $res = Invoke-WebRequest -Uri $Endpoint -TimeoutSec 5 -UseBasicParsing`,
        `        return [PSCustomObject]@{`,
        `            Status = "${ok}"`,
        `            Code   = $res.StatusCode`,
        `            Ok     = ($res.StatusCode -eq 200)`,
        `        }`,
        `    } catch {`,
        `        return [PSCustomObject]@{ Status = "Failed"; Code = 0; Ok = $false }`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "ps_foreach_process",
    emit(mod) {
      const items = toPascal(mod.collectionWords);
      return clampToTargetLines([
        `$${items} = @("api", "worker", "scheduler")`,
        `foreach ($item in $${items}) {`,
        `    $target = Join-Path $PWD "services\\$item"`,
        `    if (Test-Path $target) {`,
        `        Write-Host "Checking $item..." -ForegroundColor Cyan`,
        `    } else {`,
        `        Write-Warning "Missing directory: $target"`,
        `    }`,
        `}`,
      ]);
    },
  },
  {
    id: "ps_json_export",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const file = toKebab(mod.entityWords);
      return clampToTargetLines([
        `function Export-${entity}Report {`,
        `    param([string]$OutPath = "./${file}.json")`,
        `    $snapshot = [ordered]@{`,
        `        generatedAt = (Get-Date).ToUniversalTime().ToString("o")`,
        `        host        = $env:COMPUTERNAME`,
        `        processes   = (Get-Process | Select-Object -First 5 -ExpandProperty Name)`,
        `    }`,
        `    $snapshot | ConvertTo-Json -Depth 4 | Set-Content -Path $OutPath -Encoding UTF8`,
        `}`,
      ]);
    },
  },
  {
    id: "ps_switch_router",
    emit(mod) {
      const ok = toPascal([mod.functions[0]!.statusOk]);
      const alt = toPascal([mod.functions[0]!.statusFallback]);
      return clampToTargetLines([
        `param([string]$Action = "${ok}")`,
        `switch ($Action.ToLower()) {`,
        `    "${ok.toLowerCase()}"  { Write-Host "Running ${ok}" -ForegroundColor Green }`,
        `    "${alt.toLowerCase()}" { Write-Host "Handling ${alt}" -ForegroundColor Yellow }`,
        `    default { throw "Unknown action: $Action" }`,
        `}`,
      ]);
    },
  },
];

function runPack(list: Archetype[], mod: ProceduralModule, salt: number): ArchetypeResult {
  const rng = createRng(mod.seed ^ salt);
  const arch = pickArchetype(rng, list, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export const emitRPack = (mod: ProceduralModule) => runPack(R_ARCHETYPES, mod, 0x101);
export const emitJuliaPack = (mod: ProceduralModule) => runPack(JULIA_ARCHETYPES, mod, 0x102);
export const emitOCamlPack = (mod: ProceduralModule) => runPack(OCAML_ARCHETYPES, mod, 0x103);
export const emitFSharpPack = (mod: ProceduralModule) => runPack(FSHARP_ARCHETYPES, mod, 0x104);
export const emitClojurePack = (mod: ProceduralModule) => runPack(CLOJURE_ARCHETYPES, mod, 0x105);
export const emitPerlPack = (mod: ProceduralModule) => runPack(PERL_ARCHETYPES, mod, 0x106);
export const emitGroovyPack = (mod: ProceduralModule) => runPack(GROOVY_ARCHETYPES, mod, 0x107);
export const emitSolidityPack = (mod: ProceduralModule) => runPack(SOLIDITY_ARCHETYPES, mod, 0x108);
export const emitDockerfilePack = (mod: ProceduralModule) => runPack(DOCKERFILE_ARCHETYPES, mod, 0x109);
export const emitTerraformPack = (mod: ProceduralModule) => runPack(TERRAFORM_ARCHETYPES, mod, 0x10a);
export const emitTomlPack = (mod: ProceduralModule) => runPack(TOML_ARCHETYPES, mod, 0x10b);
export const emitPowerShellPack = (mod: ProceduralModule) => runPack(POWERSHELL_ARCHETYPES, mod, 0x10c);
