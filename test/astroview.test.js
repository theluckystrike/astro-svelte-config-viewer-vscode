'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  detectFormat,
  parseAstroSvelteConfig,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryCsv,
  buildInventoryMarkdown,
} = require('../src/astroview');
const { AstroSvelteViewModel } = require('../src/view');
const { editorHtml, csp } = require('../src/html');

const SAMPLES = path.join(__dirname, '..', 'samples');

describe('Astro, SvelteKit & Nuxt config parser', () => {
  it('detects Astro, SvelteKit and Nuxt config formats accurately', () => {
    assert.equal(detectFormat("import { defineConfig } from 'astro/config';", 'astro.config.mjs'), 'Astro Config');
    assert.equal(detectFormat("import adapter from '@sveltejs/adapter-node';", 'svelte.config.js'), 'SvelteKit Config');
    assert.equal(detectFormat('export default defineNuxtConfig({ ssr: true });', 'nuxt.config.ts'), 'Nuxt Config');
  });

  it('parses sample astro.config.mjs and flags http site, checkOrigin:false, open host and sourcemap', () => {
    const buf = fs.readFileSync(path.join(SAMPLES, 'astro.config.mjs'));
    const parsed = parseAstroSvelteConfig(buf, 'astro.config.mjs');
    assert.equal(parsed.meta.format, 'Astro Config');
    assert.ok(parsed.adapterItems.length >= 2);
    assert.ok(parsed.integrationItems.length >= 3);
    const rules = new Set(parsed.findings.map((f) => f.rule));
    assert.ok(rules.has('FRAMEWORK-HTTP-SITE-URL'));
    assert.ok(rules.has('FRAMEWORK-CHECK-ORIGIN-OFF'));
    assert.ok(rules.has('FRAMEWORK-DEV-HOST-OPEN'));
    assert.ok(rules.has('FRAMEWORK-PROD-SOURCEMAP'));
  });

  it('parses sample svelte.config.js and flags adapter-auto and disabled csrf checkOrigin', () => {
    const buf = fs.readFileSync(path.join(SAMPLES, 'svelte.config.js'));
    const parsed = parseAstroSvelteConfig(buf, 'svelte.config.js');
    assert.equal(parsed.meta.format, 'SvelteKit Config');
    const rules = new Set(parsed.findings.map((f) => f.rule));
    assert.ok(rules.has('FRAMEWORK-ADAPTER-AUTO'));
    assert.ok(rules.has('FRAMEWORK-CHECK-ORIGIN-OFF'));
    assert.ok(parsed.integrationItems.some((x) => x.category === 'alias' && x.name === '$components'));
  });

  it('parses sample nuxt.config.ts and flags inline secret and wildcard cors', () => {
    const buf = fs.readFileSync(path.join(SAMPLES, 'nuxt.config.ts'));
    const parsed = parseAstroSvelteConfig(buf, 'nuxt.config.ts');
    assert.equal(parsed.meta.format, 'Nuxt Config');
    const rules = new Set(parsed.findings.map((f) => f.rule));
    assert.ok(rules.has('FRAMEWORK-INLINE-SECRET'));
    assert.ok(rules.has('FRAMEWORK-CORS-WILDCARD'));
  });

  it('filters and paginates via AstroSvelteViewModel and generates audit/diff/inventory exports', () => {
    const p1 = parseAstroSvelteConfig(fs.readFileSync(path.join(SAMPLES, 'astro.config.mjs')), 'astro.config.mjs');
    const p2 = parseAstroSvelteConfig(fs.readFileSync(path.join(SAMPLES, 'svelte.config.js')), 'svelte.config.js');
    const vm = new AstroSvelteViewModel(p1, 'astro.config.mjs', 512);
    assert.equal(vm.totalCount(), p1.rows.length);
    assert.ok(vm.setFilter({ kind: 'findings', text: 'checkorigin' }) >= 1);
    assert.ok(vm.detail(1).name);

    const audit = buildAuditMarkdown([{ fileName: 'astro.config.mjs', parsed: p1 }]);
    assert.ok(audit.includes('# Astro, SvelteKit & Nuxt Config Security Audit'));

    const diff = buildDiffMarkdown('astro.config.mjs', p1, 'svelte.config.js', p2);
    assert.ok(diff.includes('## Added Entries'));

    const csv = buildInventoryCsv(p1);
    assert.ok(csv.startsWith('line,format,category,scope,name,value,status,risk,errors,warnings'));
    const md = buildInventoryMarkdown(p1, 'astro.config.mjs');
    assert.ok(md.includes('# Framework Config Inventory: astro.config.mjs'));
  });

  it('builds strict CSP HTML without unsafe-inline', () => {
    const header = csp('vscode-resource:', 'abc123');
    assert.ok(header.includes("default-src 'none'"));
    assert.ok(!header.includes('unsafe-inline'));
    const html = editorHtml({ cspSource: 'vscode-resource:', script: 'v.js', styleUri: 'v.css', title: 'astro.config.mjs', nonce: 'abc123' });
    assert.ok(html.includes('nonce="abc123"'));
  });
});
