import { createRng } from "../prng";
import { toKebab, toSnake } from "../vocab";
import type { ProceduralModule } from "../ast";
import { clampToTargetLines, pickArchetype, type Archetype, type ArchetypeResult } from "./shared";

const SQL_ARCHETYPES: Archetype[] = [
  {
    id: "window_rank",
    emit(mod, rng) {
      const table = rng.pick(mod.pack.tables);
      const col = toSnake(mod.functions[0]!.numericField.words);
      return clampToTargetLines([
        `SELECT`,
        `  id,`,
        `  ${col},`,
        `  ROW_NUMBER() OVER (ORDER BY ${col} DESC) AS rank_pos,`,
        `  ROUND(AVG(${col}) OVER (), 2) AS avg_all`,
        `FROM ${table}`,
        `WHERE ${col} <= ${mod.functions[0]!.threshold}`,
        `LIMIT 25;`,
      ]);
    },
  },
  {
    id: "cte_rollup",
    emit(mod, rng) {
      const table = rng.pick(mod.pack.tables);
      const f1 = toSnake(mod.fields[0]?.words ?? ["status"]);
      const numCol = toSnake(mod.functions[0]!.numericField.words);
      return clampToTargetLines([
        `WITH recent AS (`,
        `  SELECT ${f1}, COALESCE(${numCol}, 0) AS val`,
        `  FROM ${table}`,
        `  WHERE created_at >= NOW() - INTERVAL '24 hours'`,
        `)`,
        `SELECT ${f1}, COUNT(*) AS total, MAX(val) AS peak`,
        `FROM recent`,
        `GROUP BY ${f1}`,
        `ORDER BY total DESC;`,
      ]);
    },
  },
  {
    id: "create_table_idx",
    emit(mod, rng) {
      const table = rng.pick(mod.pack.tables);
      return clampToTargetLines([
        `CREATE TABLE IF NOT EXISTS ${table} (`,
        `  id TEXT PRIMARY KEY,`,
        `  status TEXT NOT NULL DEFAULT '${mod.functions[0]!.statusOk}',`,
        `  value INTEGER NOT NULL DEFAULT 0,`,
        `  created_at TIMESTAMP NOT NULL DEFAULT NOW()`,
        `);`,
        `CREATE INDEX IF NOT EXISTS idx_${table}_status ON ${table}(status);`,
      ]);
    },
  },
  {
    id: "upsert_conflict",
    emit(mod, rng) {
      const table = rng.pick(mod.pack.tables);
      return clampToTargetLines([
        `INSERT INTO ${table} (id, status, value)`,
        `VALUES ('${mod.pack.prefixes[0]}_101', '${mod.functions[0]!.statusOk}', ${mod.functions[0]!.threshold})`,
        `ON CONFLICT (id) DO UPDATE`,
        `SET status = EXCLUDED.status,`,
        `    value = EXCLUDED.value`,
        `RETURNING id, status, value;`,
      ]);
    },
  },
  {
    id: "multi_join",
    emit(mod, rng) {
      const t1 = mod.pack.tables[0] ?? "items";
      const t2 = mod.pack.tables[1] ?? "events";
      return clampToTargetLines([
        `SELECT a.id, a.status, COUNT(b.id) AS event_count`,
        `FROM ${t1} a`,
        `LEFT JOIN ${t2} b ON b.parent_id = a.id`,
        `WHERE a.created_at >= NOW() - INTERVAL '${rng.pick([7, 14, 30])} days'`,
        `GROUP BY a.id, a.status`,
        `HAVING COUNT(b.id) > 0;`,
      ]);
    },
  },
  {
    id: "update_returning",
    emit(mod, rng) {
      const table = rng.pick(mod.pack.tables);
      return clampToTargetLines([
        `UPDATE ${table}`,
        `SET status = '${mod.functions[0]!.statusFallback}'`,
        `WHERE value > ${mod.functions[0]!.threshold}`,
        `  AND status = '${mod.functions[0]!.statusOk}'`,
        `RETURNING id, status;`,
      ]);
    },
  },
  {
    id: "txn_migration",
    emit(mod, rng) {
      const table = rng.pick(mod.pack.tables);
      return clampToTargetLines([
        `BEGIN;`,
        `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE;`,
        `UPDATE ${table} SET archived = TRUE WHERE created_at < NOW() - INTERVAL '90 days';`,
        `COMMIT;`,
      ]);
    },
  },
];

const BASH_ARCHETYPES: Archetype[] = [
  {
    id: "deploy_trap",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `#!/usr/bin/env bash`,
        `set -euo pipefail`,
        `tmp_dir="$(mktemp -d)"`,
        `trap 'rm -rf "$tmp_dir"' EXIT`,
        `echo "deploying ${slug}..."`,
        `cp -r ./dist "$tmp_dir/release"`,
        `echo "done"`,
      ]);
    },
  },
  {
    id: "getopts_cli",
    emit(mod) {
      return clampToTargetLines([
        `#!/usr/bin/env bash`,
        `limit=${mod.functions[0]!.threshold}`,
        `while getopts "l:v" opt; do`,
        `  case "$opt" in`,
        `    l) limit="$OPTARG" ;;`,
        `    v) set -x ;;`,
        `    *) exit 1 ;;`,
        `  esac`,
        `done`,
        `echo "limit=$limit"`,
      ]);
    },
  },
  {
    id: "health_retry",
    emit(mod, rng) {
      const port = rng.pick([3000, 8080, 9090]);
      return clampToTargetLines([
        `#!/usr/bin/env bash`,
        `for attempt in {1..5}; do`,
        `  if curl -sf "http://localhost:${port}/health" > /dev/null; then`,
        `    echo "healthy on attempt $attempt"`,
        `    exit 0`,
        `  fi`,
        `  sleep "$attempt"`,
        `done`,
        `exit 1`,
      ]);
    },
  },
  {
    id: "log_awk_pipe",
    emit(mod) {
      return clampToTargetLines([
        `#!/usr/bin/env bash`,
        `log_file="\${1:-/var/log/${mod.pack.name}.log}"`,
        `grep -E "ERROR|WARN" "$log_file" \\`,
        `  | awk '{print $2}' \\`,
        `  | sort | uniq -c | sort -nr | head -n 10`,
      ]);
    },
  },
  {
    id: "backup_rotate",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `#!/usr/bin/env bash`,
        `stamp="$(date -u +%Y%m%dT%H%M%SZ)"`,
        `tar -czf "/tmp/${slug}-$stamp.tar.gz" "${mod.pack.paths[0]}"`,
        `find /tmp -name "${slug}-*.tar.gz" -mtime +7 -delete`,
      ]);
    },
  },
  {
    id: "parallel_check",
    emit(mod) {
      return clampToTargetLines([
        `#!/usr/bin/env bash`,
        `for svc in api worker scheduler; do`,
        `  echo "checking ${mod.pack.name}-$svc"`,
        `done | xargs -P 3 -I {} sh -c '{}'`,
      ]);
    },
  },
];

const CLI_ARCHETYPES: Archetype[] = [
  {
    id: "git_workflow",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `git fetch origin && git checkout -b feat/${slug}`,
        `git log --oneline -n ${rng.int(5, 15)} --graph`,
        `git diff --stat main...HEAD`,
        `git commit -am "feat: add ${slug}"`,
      ]);
    },
  },
  {
    id: "docker_ops",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `docker build -t ${mod.pack.prefixes[0]}/${slug}:v1 .`,
        `docker compose up -d --build ${slug}`,
        `docker logs -f --tail 100 ${slug}`,
        `docker system prune -f`,
      ]);
    },
  },
  {
    id: "k8s_debug",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `kubectl get pods -n prod -l app=${slug}`,
        `kubectl rollout status deploy/${slug} -n prod`,
        `kubectl logs -l app=${slug} --tail=50 -f`,
      ]);
    },
  },
  {
    id: "text_pipeline",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `rg -n "${slug}" src/ --glob '!dist/**'`,
        `fd -e ts -e py src/ | wc -l`,
        `jq '.items[] | {id, status}' response.json`,
      ]);
    },
  },
  {
    id: "net_diag",
    emit(mod, rng) {
      const port = rng.pick([3000, 5432, 8080]);
      return clampToTargetLines([
        `curl -sS -o /dev/null -w "%{http_code}\\n" http://localhost:${port}/health`,
        `lsof -iTCP:${port} -sTCP:LISTEN -n -P`,
        `dig +short ${mod.pack.name}.example.com`,
      ]);
    },
  },
];

const REGEX_ARCHETYPES: Archetype[] = [
  {
    id: "log_extract",
    emit(mod) {
      const s0 = mod.pack.statuses[0]!.toUpperCase();
      const s1 = mod.pack.statuses[1]!.toUpperCase();
      return clampToTargetLines([
        `// match status badge and payload`,
        `/\\[(${s0}|${s1})\\]\\s+(.+)$/gm`,
        `// extract key=value fields`,
        `/([a-z_]+)=(?:"([^"]*)"|([^\\s]+))/g`,
      ]);
    },
  },
  {
    id: "validators",
    emit() {
      return clampToTargetLines([
        `// ipv4 with optional port`,
        `/\\b(?:\\d{1,3}\\.){3}\\d{1,3}(?::\\d{2,5})?\\b/`,
        `// uuid v4`,
        `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i`,
      ]);
    },
  },
  {
    id: "url_routes",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      return clampToTargetLines([
        `// slug path segments`,
        `/^\\/${slug}\\/[a-z0-9]+(?:-[a-z0-9]+)*$/i`,
        `// query param pair`,
        `/[?&]([a-zA-Z0-9_]+)=([^&#]+)/g`,
      ]);
    },
  },
  {
    id: "lexer_tokens",
    emit(mod) {
      const p = mod.pack.prefixes[0]!;
      return clampToTargetLines([
        `// ${p} identifier token`,
        `/\\b${p}_[a-f0-9]{8,12}\\b/`,
        `// hex literal or float`,
        `/\\b(?:0x[a-fA-F0-9]+|\\d+(?:\\.\\d+)?)\\b/g`,
      ]);
    },
  },
  {
    id: "semver_dates",
    emit() {
      return clampToTargetLines([
        `// iso-8601 timestamp`,
        `/^\\d{4}-\\d{2}-\\d{2}(?:[T ]\\d{2}:\\d{2}:\\d{2}Z)?$/`,
        `// semantic version`,
        `/^v?(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/`,
      ]);
    },
  },
];

function runPack(list: Archetype[], mod: ProceduralModule, salt: number): ArchetypeResult {
  const rng = createRng(mod.seed ^ salt);
  const arch = pickArchetype(rng, list, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export const emitSqlPack = (m: ProceduralModule) => runPack(SQL_ARCHETYPES, m, 0x51a7);
export const emitBashPack = (m: ProceduralModule) => runPack(BASH_ARCHETYPES, m, 0xba54);
export const emitCliPack = (m: ProceduralModule) => runPack(CLI_ARCHETYPES, m, 0x4110);
export const emitRegexPack = (m: ProceduralModule) => runPack(REGEX_ARCHETYPES, m, 0x2e63);
