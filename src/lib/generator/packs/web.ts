import { createRng } from "../prng";
import { toCamel, toKebab, toPascal, toSnake } from "../vocab";
import type { ProceduralModule } from "../ast";
import { clampToTargetLines, pickArchetype, type Archetype, type ArchetypeResult } from "./shared";

const HTML_ARCHETYPES: Archetype[] = [
  {
    id: "navbar_header",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      const brand = mod.pack.prefixes[0]!;
      const links = rng.pickN(["overview", "docs", "pricing", "metrics", "logs", "settings"], 4);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- responsive site header -->`);
      lines.push(`<header class="site-header">`);
      lines.push(`  <a href="/" class="brand">${brand}</a>`);
      lines.push(`  <nav aria-label="Primary">`);
      lines.push(`    <ul class="nav-list">`);
      for (const l of links) {
        lines.push(`      <li><a href="/${l}">${l}</a></li>`);
      }
      lines.push(`    </ul>`);
      lines.push(`  </nav>`);
      lines.push(`  <button type="button" data-action="${slug}">sign in</button>`);
      lines.push(`</header>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "dialog_modal",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const title = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- native accessible modal dialog -->`);
      lines.push(`<dialog id="${slug}-dialog" aria-labelledby="${slug}-title">`);
      lines.push(`  <form method="dialog" class="dialog-card">`);
      lines.push(`    <h2 id="${slug}-title">Confirm ${title}</h2>`);
      lines.push(`    <p>${fn.comment}.</p>`);
      lines.push(`    <menu class="dialog-actions">`);
      lines.push(`      <button value="cancel" type="submit">cancel</button>`);
      lines.push(`      <button value="confirm" class="primary">${fn.verbWords[0]}</button>`);
      lines.push(`    </menu>`);
      lines.push(`  </form>`);
      lines.push(`</dialog>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "data_table",
    emit(mod) {
      const title = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const f1 = toSnake(fn.stringField.words);
      const f2 = toSnake(fn.numericField.words);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- sortable ${mod.pack.name} summary table -->`);
      lines.push(`<table class="stats-table">`);
      lines.push(`  <caption>${title} Overview</caption>`);
      lines.push(`  <thead>`);
      lines.push(`    <tr>`);
      lines.push(`      <th scope="col">${f1}</th>`);
      lines.push(`      <th scope="col">${f2}</th>`);
      lines.push(`      <th scope="col">status</th>`);
      lines.push(`    </tr>`);
      lines.push(`  </thead>`);
      lines.push(`  <tbody>`);
      lines.push(`    <tr>`);
      lines.push(`      <td>${fn.stringField.sample.replace(/"/g, "")}</td>`);
      lines.push(`      <td>${fn.threshold}</td>`);
      lines.push(`      <td><span class="pill">${fn.statusOk}</span></td>`);
      lines.push(`    </tr>`);
      lines.push(`  </tbody>`);
      lines.push(`</table>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "editorial_article",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- semantic article block -->`);
      lines.push(`<article class="post" id="${slug}">`);
      lines.push(`  <header>`);
      lines.push(`    <p class="eyebrow">${mod.pack.name}</p>`);
      lines.push(`    <h1>Understanding ${toPascal(mod.entityWords)}</h1>`);
      lines.push(`    <time datetime="2026-12-25">December 25, 2026</time>`);
      lines.push(`  </header>`);
      lines.push(`  <p>${fn.comment}. Keep changes small and measured.</p>`);
      lines.push(`  <figure>`);
      lines.push(`    <img src="/assets/${slug}.png" alt="${slug} diagram" />`);
      lines.push(`    <figcaption>Snapshot of current ${mod.pack.name} flow.</figcaption>`);
      lines.push(`  </figure>`);
      lines.push(`</article>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "pricing_grid",
    emit(mod, rng) {
      const p1 = rng.pick([0, 9, 12]);
      const p2 = rng.pick([19, 29, 39]);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- two-tier pricing section -->`);
      lines.push(`<section class="pricing" aria-label="Plans">`);
      lines.push(`  <div class="tier">`);
      lines.push(`    <h3>Starter</h3>`);
      lines.push(`    <p class="price">$${p1}<span>/mo</span></p>`);
      lines.push(`    <ul><li>Core ${mod.pack.name} access</li><li>Community support</li></ul>`);
      lines.push(`    <a href="/signup?plan=starter">get started</a>`);
      lines.push(`  </div>`);
      lines.push(`  <div class="tier featured">`);
      lines.push(`    <h3>Pro</h3>`);
      lines.push(`    <p class="price">$${p2}<span>/mo</span></p>`);
      lines.push(`    <ul><li>Priority queues</li><li>Custom webhooks</li></ul>`);
      lines.push(`    <a href="/signup?plan=pro">upgrade</a>`);
      lines.push(`  </div>`);
      lines.push(`</section>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "faq_accordion",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- zero-js native disclosure accordion -->`);
      lines.push(`<section class="faq">`);
      lines.push(`  <h2>Frequently Asked</h2>`);
      lines.push(`  <details open>`);
      lines.push(`    <summary>How does ${mod.pack.name} handle limits?</summary>`);
      lines.push(`    <p>${fn.comment} up to ${fn.threshold} items.</p>`);
      lines.push(`  </details>`);
      lines.push(`  <details>`);
      lines.push(`    <summary>What happens when state is ${fn.statusFallback}?</summary>`);
      lines.push(`    <p>Requests retry cleanly until the window resets.</p>`);
      lines.push(`  </details>`);
      lines.push(`</section>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "settings_form",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- accessible preferences form -->`);
      lines.push(`<form class="settings-form" action="/api/${slug}" method="post">`);
      lines.push(`  <fieldset>`);
      lines.push(`    <legend>${toPascal(mod.entityWords)} Options</legend>`);
      lines.push(`    <label for="mode">mode</label>`);
      lines.push(`    <select id="mode" name="mode">`);
      lines.push(`      <option value="${fn.statusOk}">${fn.statusOk}</option>`);
      lines.push(`      <option value="${fn.statusFallback}">${fn.statusFallback}</option>`);
      lines.push(`    </select>`);
      lines.push(`    <label for="limit">threshold</label>`);
      lines.push(`    <input id="limit" name="limit" type="range" min="1" max="${fn.threshold}" />`);
      lines.push(`    <label><input type="checkbox" name="strict" checked /> strict mode</label>`);
      lines.push(`  </fieldset>`);
      lines.push(`  <button type="submit">save changes</button>`);
      lines.push(`</form>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "dashboard_kpis",
    emit(mod, rng) {
      const k1 = rng.int(120, 980);
      const k2 = (rng.int(940, 999) / 10).toFixed(1);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- compact metric tiles -->`);
      lines.push(`<section class="kpi-row" aria-label="Metrics">`);
      lines.push(`  <div class="kpi">`);
      lines.push(`    <span class="label">active ${mod.pack.name}</span>`);
      lines.push(`    <strong class="value">${k1}</strong>`);
      lines.push(`  </div>`);
      lines.push(`  <div class="kpi">`);
      lines.push(`    <span class="label">success rate</span>`);
      lines.push(`    <strong class="value">${k2}%</strong>`);
      lines.push(`  </div>`);
      lines.push(`  <div class="kpi">`);
      lines.push(`    <span class="label">p95 latency</span>`);
      lines.push(`    <strong class="value">${rng.int(12, 88)}ms</strong>`);
      lines.push(`  </div>`);
      lines.push(`</section>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "document_shell",
    emit(mod) {
      const title = toPascal(mod.entityWords);
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      lines.push(`<!doctype html>`);
      lines.push(`<html lang="en">`);
      lines.push(`  <head>`);
      lines.push(`    <meta charset="utf-8" />`);
      lines.push(`    <meta name="viewport" content="width=device-width, initial-scale=1" />`);
      lines.push(`    <title>${title} | ${mod.pack.name}</title>`);
      lines.push(`    <link rel="stylesheet" href="/styles/${slug}.css" />`);
      lines.push(`  </head>`);
      lines.push(`  <body>`);
      lines.push(`    <main id="app" data-pack="${mod.pack.name}"></main>`);
      lines.push(`    <script type="module" src="/js/main.js"></script>`);
      lines.push(`  </body>`);
      lines.push(`</html>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "media_card_dl",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- media preview with definition metadata -->`);
      lines.push(`<article class="media-card">`);
      lines.push(`  <picture>`);
      lines.push(`    <source srcset="/img/${slug}.avif" type="image/avif" />`);
      lines.push(`    <img src="/img/${slug}.jpg" alt="${slug} preview" loading="lazy" />`);
      lines.push(`  </picture>`);
      lines.push(`  <dl class="meta">`);
      lines.push(`    <dt>status</dt>`);
      lines.push(`    <dd>${fn.statusOk}</dd>`);
      lines.push(`    <dt>budget</dt>`);
      lines.push(`    <dd>${fn.threshold}</dd>`);
      lines.push(`  </dl>`);
      lines.push(`</article>`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "interactive_toolbar",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`<!-- mixed-density toolbar layout -->`);
      lines.push(`<main>`);
      lines.push(`  <nav aria-label="${toPascal(mod.entityWords)} actions">`);
      lines.push(`    <ul>`);
      lines.push(`      <li><button type="button" data-action="${slug}" aria-pressed="false">${fn.statusOk}</button></li>`);
      lines.push(`      <li><a href="/${slug}?limit=${fn.threshold}" rel="noopener">Inspect</a></li>`);
      lines.push(`    </ul>`);
      lines.push(`  </nav>`);
      lines.push(`</main>`);
      return clampToTargetLines(lines);
    },
  },
];

const CSS_ARCHETYPES: Archetype[] = [
  {
    id: "grid_layout",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`/* responsive auto-fit grid */`);
      lines.push(`.${slug}-grid {`);
      lines.push(`  display: grid;`);
      lines.push(`  grid-template-columns: repeat(auto-fit, minmax(${rng.pick(["200px", "240px", "280px"])}, 1fr));`);
      lines.push(`  gap: ${rng.pick(["0.75rem", "1rem", "1.25rem"])};`);
      lines.push(`  padding: 1.5rem;`);
      lines.push(`  border-radius: 12px;`);
      lines.push(`  background: var(--bg-alt);`);
      lines.push(`}`);
      lines.push("");
      lines.push(`.${slug}-card:hover {`);
      lines.push(`  transform: translateY(-2px);`);
      lines.push(`  transition: transform 150ms ease, color 125ms ease;`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "sticky_navbar",
    emit(mod) {
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`/* translucent sticky header bar */`);
      lines.push(`.site-header {`);
      lines.push(`  position: sticky;`);
      lines.push(`  top: 0;`);
      lines.push(`  z-index: 40;`);
      lines.push(`  display: flex;`);
      lines.push(`  align-items: center;`);
      lines.push(`  justify-content: space-between;`);
      lines.push(`  gap: 1.5rem;`);
      lines.push(`  padding: 0.9rem 1.5rem;`);
      lines.push(`  backdrop-filter: blur(10px);`);
      lines.push(`  border-bottom: 1px solid var(--sub-alt);`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "keyframes_motion",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`/* subtle entrance animation respecting reduced motion */`);
      lines.push(`@keyframes ${slug}-rise {`);
      lines.push(`  from { opacity: 0; transform: translate3d(0, 8px, 0); }`);
      lines.push(`  to { opacity: 1; transform: translate3d(0, 0, 0); }`);
      lines.push(`}`);
      lines.push("");
      lines.push(`.${slug}-enter {`);
      lines.push(`  animation: ${slug}-rise 220ms cubic-bezier(0.22, 1, 0.36, 1) both;`);
      lines.push(`}`);
      lines.push("");
      lines.push(`@media (prefers-reduced-motion: reduce) {`);
      lines.push(`  .${slug}-enter { animation: none; }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "theme_tokens",
    emit() {
      const lines: string[] = [];
      lines.push(`:root {`);
      lines.push(`  --surface: #1c1f23;`);
      lines.push(`  --ink: #e6eaef;`);
      lines.push(`  --accent: #58c9a5;`);
      lines.push(`  --radius: 0.625rem;`);
      lines.push(`}`);
      lines.push("");
      lines.push(`@media (prefers-color-scheme: light) {`);
      lines.push(`  :root {`);
      lines.push(`    --surface: #f5f4f0;`);
      lines.push(`    --ink: #1f2328;`);
      lines.push(`    --accent: #a67c00;`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "button_states",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      lines.push(`.${slug}-btn {`);
      lines.push(`  display: inline-flex;`);
      lines.push(`  align-items: center;`);
      lines.push(`  gap: 0.5rem;`);
      lines.push(`  padding: 0.6rem 1rem;`);
      lines.push(`  border-radius: 8px;`);
      lines.push(`  background: var(--bg-alt);`);
      lines.push(`  color: var(--text);`);
      lines.push(`  transition: background 125ms ease, color 125ms ease;`);
      lines.push(`}`);
      lines.push(`.${slug}-btn:hover { background: var(--text); color: var(--bg); }`);
      lines.push(`.${slug}-btn:focus-visible { outline: 2px solid var(--main); outline-offset: 2px; }`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "container_query",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      lines.push(`.${slug}-shell {`);
      lines.push(`  container-type: inline-size;`);
      lines.push(`  container-name: panel;`);
      lines.push(`}`);
      lines.push("");
      lines.push(`@container panel (min-width: 520px) {`);
      lines.push(`  .${slug}-row {`);
      lines.push(`    display: grid;`);
      lines.push(`    grid-template-columns: 1.4fr 1fr;`);
      lines.push(`    align-items: center;`);
      lines.push(`    gap: 1.25rem;`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "form_controls",
    emit() {
      const lines: string[] = [];
      lines.push(`.field-input {`);
      lines.push(`  width: 100%;`);
      lines.push(`  padding: 0.65rem 0.9rem;`);
      lines.push(`  border: 1px solid transparent;`);
      lines.push(`  border-radius: 8px;`);
      lines.push(`  background: var(--bg-alt);`);
      lines.push(`  color: var(--text);`);
      lines.push(`  font: inherit;`);
      lines.push(`}`);
      lines.push(`.field-input:focus {`);
      lines.push(`  outline: none;`);
      lines.push(`  border-color: var(--main);`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "prose_typography",
    emit() {
      const lines: string[] = [];
      lines.push(`.prose {`);
      lines.push(`  max-width: 68ch;`);
      lines.push(`  margin-inline: auto;`);
      lines.push(`  line-height: 1.65;`);
      lines.push(`  font-size: clamp(0.95rem, 1vw + 0.5rem, 1.12rem);`);
      lines.push(`}`);
      lines.push(`.prose h1 {`);
      lines.push(`  font-size: clamp(1.8rem, 3vw, 2.6rem);`);
      lines.push(`  letter-spacing: -0.025em;`);
      lines.push(`  text-wrap: balance;`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "modal_overlay",
    emit() {
      const lines: string[] = [];
      lines.push(`.modal-backdrop {`);
      lines.push(`  position: fixed;`);
      lines.push(`  inset: 0;`);
      lines.push(`  display: grid;`);
      lines.push(`  place-items: center;`);
      lines.push(`  padding: 1rem;`);
      lines.push(`  background: rgb(0 0 0 / 0.65);`);
      lines.push(`  backdrop-filter: blur(4px);`);
      lines.push(`}`);
      lines.push(`.modal-card {`);
      lines.push(`  width: min(100%, 42rem);`);
      lines.push(`  border-radius: 16px;`);
      lines.push(`  box-shadow: 0 24px 64px rgb(0 0 0 / 0.5);`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
];

const YAML_ARCHETYPES: Archetype[] = [
  {
    id: "github_actions",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      lines.push(`name: ${slug} ci`);
      lines.push(`on:`);
      lines.push(`  push:`);
      lines.push(`    branches: [main]`);
      lines.push(`jobs:`);
      lines.push(`  verify:`);
      lines.push(`    runs-on: ubuntu-latest`);
      lines.push(`    steps:`);
      lines.push(`      - uses: actions/checkout@v4`);
      lines.push(`      - run: npm ci`);
      lines.push(`      - run: npm test -- --run`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "docker_compose",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      const port = rng.pick([3000, 4000, 8080]);
      const lines: string[] = [];
      lines.push(`services:`);
      lines.push(`  ${slug}:`);
      lines.push(`    image: ghcr.io/org/${slug}:latest`);
      lines.push(`    restart: unless-stopped`);
      lines.push(`    ports:`);
      lines.push(`      - "${port}:${port}"`);
      lines.push(`    environment:`);
      lines.push(`      LOG_LEVEL: info`);
      lines.push(`      MAX_ITEMS: "${mod.functions[0]!.threshold}"`);
      lines.push(`    depends_on: [redis]`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "k8s_deployment",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      lines.push(`apiVersion: apps/v1`);
      lines.push(`kind: Deployment`);
      lines.push(`metadata:`);
      lines.push(`  name: ${slug}`);
      lines.push(`spec:`);
      lines.push(`  replicas: ${rng.int(2, 5)}`);
      lines.push(`  selector:`);
      lines.push(`    matchLabels:`);
      lines.push(`      app: ${slug}`);
      lines.push(`  template:`);
      lines.push(`    spec:`);
      lines.push(`      containers:`);
      lines.push(`        - name: api`);
      lines.push(`          image: ${mod.pack.prefixes[0]}/${slug}:1.2.0`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "openapi_spec",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      lines.push(`openapi: 3.1.0`);
      lines.push(`info:`);
      lines.push(`  title: ${toPascal(mod.entityWords)} API`);
      lines.push(`  version: 1.0.0`);
      lines.push(`paths:`);
      lines.push(`  /${slug}:`);
      lines.push(`    get:`);
      lines.push(`      summary: List ${mod.pack.name} items`);
      lines.push(`      responses:`);
      lines.push(`        "200":`);
      lines.push(`          description: OK`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "alert_rules",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`groups:`);
      lines.push(`  - name: ${mod.pack.name}.alerts`);
      lines.push(`    rules:`);
      lines.push(`      - alert: High${toPascal(mod.entityWords)}Latency`);
      lines.push(`        expr: rate(errors_total[5m]) > 0.05`);
      lines.push(`        for: 3m`);
      lines.push(`        labels:`);
      lines.push(`          severity: warning`);
      lines.push(`        annotations:`);
      lines.push(`          summary: "${fn.errorMsg}"`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "helm_values",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      const lines: string[] = [];
      lines.push(`replicaCount: ${rng.int(2, 4)}`);
      lines.push(`image:`);
      lines.push(`  repository: registry.dev/${slug}`);
      lines.push(`  pullPolicy: IfNotPresent`);
      lines.push(`resources:`);
      lines.push(`  limits:`);
      lines.push(`    cpu: 500m`);
      lines.push(`    memory: 512Mi`);
      lines.push(`autoscaling:`);
      lines.push(`  enabled: true`);
      lines.push(`  maxReplicas: 10`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "app_config",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`service: ${mod.pack.prefixes[0]}-${slug}`);
      lines.push(`version: ${rng.int(1, 3)}.${rng.int(0, 9)}.0`);
      lines.push(`network:`);
      lines.push(`  port: ${rng.pick([3000, 5432, 8080])}`);
      lines.push(`  timeout_ms: ${fn.threshold * 10}`);
      lines.push(`limits:`);
      lines.push(`  max_retries: ${fn.stepLimit}`);
      lines.push(`  status: ${fn.statusOk}`);
      lines.push(`tags:`);
      lines.push(`  - ${mod.pack.name}`);
      lines.push(`  - ${fn.statusOk}`);
      return clampToTargetLines(lines);
    },
  },
];

const GRAPHQL_ARCHETYPES: Archetype[] = [
  {
    id: "schema_types",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`type ${entity} {`);
      lines.push(`  id: ID!`);
      lines.push(`  ${toCamel(fn.stringField.words)}: String!`);
      lines.push(`  ${toCamel(fn.numericField.words)}: Int!`);
      lines.push(`  ${toCamel(fn.boolField.words)}: Boolean!`);
      lines.push(`}`);
      lines.push("");
      lines.push(`input ${entity}Input {`);
      lines.push(`  ${toCamel(fn.stringField.words)}: String!`);
      lines.push(`  limit: Int = ${fn.threshold}`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "query_fragments",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`fragment ${entity}Fields on ${entity} {`);
      lines.push(`  id`);
      lines.push(`  ${toCamel(fn.stringField.words)}`);
      lines.push(`  ${toCamel(fn.numericField.words)}`);
      lines.push(`}`);
      lines.push("");
      lines.push(`query List${entity}s($limit: Int = ${fn.threshold}) {`);
      lines.push(`  ${col}(limit: $limit) {`);
      lines.push(`    ...${entity}Fields`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "mutation_union",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`type ValidationError {`);
      lines.push(`  field: String!`);
      lines.push(`  message: String!`);
      lines.push(`}`);
      lines.push("");
      lines.push(`union ${entity}Result = ${entity} | ValidationError`);
      lines.push("");
      lines.push(`mutation Create${entity}($input: ${entity}Input!) {`);
      lines.push(`  create${entity}(input: $input) {`);
      lines.push(`    __typename`);
      lines.push(`    ... on ${entity} { id }`);
      lines.push(`    ... on ValidationError { message }`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "subscription_feed",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`subscription On${entity}Updated($channel: String!) {`);
      lines.push(`  ${toCamel(mod.entityWords)}Updated(channel: $channel) {`);
      lines.push(`    id`);
      lines.push(`    status`);
      lines.push(`    ${toCamel(fn.numericField.words)}`);
      lines.push(`    updatedAt`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "relay_pagination",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`type PageInfo {`);
      lines.push(`  hasNextPage: Boolean!`);
      lines.push(`  endCursor: String`);
      lines.push(`}`);
      lines.push("");
      lines.push(`type ${entity}Edge {`);
      lines.push(`  cursor: String!`);
      lines.push(`  node: ${entity}!`);
      lines.push(`}`);
      lines.push("");
      lines.push(`type ${entity}Connection {`);
      lines.push(`  edges: [${entity}Edge!]!`);
      lines.push(`  pageInfo: PageInfo!`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "interface_query",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`interface Node {`);
      lines.push(`  id: ID!`);
      lines.push(`  createdAt: String!`);
      lines.push(`}`);
      lines.push("");
      lines.push(`type ${entity} implements Node {`);
      lines.push(`  id: ID!`);
      lines.push(`  createdAt: String!`);
      lines.push(`  label: String!`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
];

const JSON_ARCHETYPES: Archetype[] = [
  {
    id: "package_manifest",
    emit(mod, rng) {
      const slug = toKebab(mod.entityWords);
      return JSON.stringify(
        {
          name: `@${mod.pack.prefixes[0]}/${slug}`,
          version: `${rng.int(1, 3)}.${rng.int(0, 9)}.0`,
          type: "module",
          scripts: {
            dev: "vite",
            build: "vite build",
            test: "vitest run",
          },
          engines: { node: ">=22" },
        },
        null,
        2
      );
    },
  },
  {
    id: "tsconfig",
    emit() {
      return JSON.stringify(
        {
          compilerOptions: {
            target: "ES2023",
            module: "ESNext",
            moduleResolution: "bundler",
            strict: true,
            noEmit: true,
            skipLibCheck: true,
          },
          include: ["src/**/*.ts", "src/**/*.tsx"],
        },
        null,
        2
      );
    },
  },
  {
    id: "api_envelope",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      return JSON.stringify(
        {
          ok: true,
          status: fn.statusOk,
          meta: {
            pack: mod.pack.name,
            count: rng.int(4, 48),
            limit: fn.threshold,
          },
          items: [{ id: `${mod.pack.prefixes[0]}_${rng.int(10, 99)}`, active: true }],
        },
        null,
        2
      );
    },
  },
  {
    id: "webhook_event",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      return JSON.stringify(
        {
          id: `evt_${rng.int(1000, 9999)}`,
          type: `${mod.pack.name}.${toSnake(mod.entityWords)}.${fn.statusOk}`,
          attempt: rng.int(1, 3),
          payload: {
            threshold: fn.threshold,
            status: fn.statusOk,
          },
        },
        null,
        2
      );
    },
  },
  {
    id: "feature_flags",
    emit(mod, rng) {
      const slug = toSnake(mod.entityWords);
      return JSON.stringify(
        {
          flags: {
            [`${slug}_enabled`]: rng.chance(0.75),
            strict_validation: rng.chance(0.5),
            rollout_pct: rng.pick([10, 25, 50, 100]),
          },
          updatedBy: "system",
        },
        null,
        2
      );
    },
  },
];

export function emitHtmlPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x4711);
  const arch = pickArchetype(rng, HTML_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export function emitCssPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0xc551);
  const arch = pickArchetype(rng, CSS_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export function emitYamlPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x7a41);
  const arch = pickArchetype(rng, YAML_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export function emitGraphqlPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x99a1);
  const arch = pickArchetype(rng, GRAPHQL_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export function emitJsonPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x1501);
  const arch = pickArchetype(rng, JSON_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
