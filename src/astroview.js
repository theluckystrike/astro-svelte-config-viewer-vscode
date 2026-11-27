'use strict';
// Offline static parser and auditor for astro.config.*, svelte.config.* and nuxt.config.*.
// Zero code execution, zero network calls, pure JavaScript line and pattern analysis.

function detectFormat(text, fileName = '') {
  const lower = String(fileName || '').toLowerCase();
  const body = String(text || '');
  if (lower.startsWith('astro.config')) return 'Astro Config';
  if (lower.startsWith('svelte.config')) return 'SvelteKit Config';
  if (lower.startsWith('nuxt.config')) return 'Nuxt Config';
  if (/\bdefineConfig\b/.test(body) && /@astrojs\/|astro\/config|integrations\s*:/.test(body)) return 'Astro Config';
  if (/@sveltejs\/|vitePreprocess|kit\s*:\s*\{/.test(body)) return 'SvelteKit Config';
  if (/\bdefineNuxtConfig\b|nitro\s*:\s*\{|runtimeConfig\s*:/.test(body)) return 'Nuxt Config';
  return 'Astro Config';
}

function stripComment(line) {
  let inSingle = false;
  let inDouble = false;
  let inTick = false;
  let esc = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const next = line[i + 1];
    if (esc) { esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (!inDouble && !inTick && ch === "'") { inSingle = !inSingle; continue; }
    if (!inSingle && !inTick && ch === '"') { inDouble = !inDouble; continue; }
    if (!inSingle && !inDouble && ch === '`') { inTick = !inTick; continue; }
    if (!inSingle && !inDouble && !inTick && ch === '/' && next === '/') {
      return line.slice(0, i);
    }
  }
  return line;
}

function extractArrayItems(text, keyRegex) {
  const m = text.match(keyRegex);
  if (!m) return [];
  const start = m.index + m[0].length;
  let depth = 1;
  let end = start;
  for (let i = start; i < text.length && depth > 0; i += 1) {
    if (text[i] === '[') depth += 1;
    else if (text[i] === ']') depth -= 1;
    end = i;
  }
  const inner = text.slice(start, end);
  return inner
    .split(',')
    .map((s) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim())
    .filter((s) => s && !s.startsWith('//'));
}

function parseAstroSvelteConfig(buf, fileName = 'astro.config.mjs') {
  const text = Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf || '');
  const lines = text.split(/\r?\n/);
  const format = detectFormat(text, fileName);

  const rows = [];
  const adapterItems = [];
  const integrationItems = [];
  const securityItems = [];
  const findings = [];

  const addFinding = (severity, rule, target, line, message) => {
    findings.push({ severity, rule, target, line: line || 1, message });
    securityItems.push({ line: line || 1, check: rule, target, status: severity, detail: message });
  };

  const addRow = ({ line, name, scope, kind, value, security, badge, risk, raw, attrs, rowFindings }) => {
    const rf = rowFindings || [];
    const errorCount = rf.filter((f) => f.severity === 'error').length;
    const warningCount = rf.filter((f) => f.severity === 'warning').length;
    rows.push({
      index: rows.length + 1,
      line: line || 1,
      name,
      scope,
      kind,
      value,
      security: security || (errorCount ? 'error' : warningCount ? 'warning' : 'ok'),
      badge: badge || kind,
      risk: risk || (errorCount ? 'high' : warningCount ? 'medium' : 'low'),
      errorCount,
      warningCount,
      raw: raw || `${name}: ${value}`,
      findings: rf,
      attrs: attrs || {},
    });
  };

  const imports = [];
  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 1;
    const raw = lines[i];
    const clean = stripComment(raw).trim();
    if (!clean) continue;

    // Imports
    const imp = clean.match(/^import\s+(.+?)\s+from\s+['"]([^'"]+)['"]/);
    if (imp) {
      const mod = imp[2];
      imports.push({ line: lineNo, binding: imp[1].trim(), module: mod });
      if (/adapter/i.test(mod)) {
        const rf = [];
        if (mod === '@sveltejs/adapter-auto') {
          const f = {
            severity: 'warning',
            rule: 'FRAMEWORK-ADAPTER-AUTO',
            target: 'kit.adapter',
            line: lineNo,
            message: '@sveltejs/adapter-auto relies on runtime environment detection; pin an explicit production adapter.',
          };
          rf.push(f);
          addFinding(f.severity, f.rule, f.target, f.line, f.message);
        }
        adapterItems.push({ line: lineNo, role: 'adapter', name: mod, value: imp[1].trim(), status: rf.length ? 'warning' : 'ok', detail: 'Imported deployment adapter' });
        addRow({ line: lineNo, name: 'adapter', scope: 'import', kind: 'adapter', value: mod, badge: 'adapter', raw: clean, attrs: { module: mod, binding: imp[1].trim() }, rowFindings: rf });
      } else if (/^@(astrojs|sveltejs|nuxt)\/|tailwindcss|mdx|sitemap|react|vue|solid|preact|partytown|vite/i.test(mod)) {
        integrationItems.push({ line: lineNo, category: 'import', name: mod, value: imp[1].trim(), status: 'ok', detail: 'Framework package import' });
      }
      continue;
    }

    // Site / base URL
    const siteM = clean.match(/^(site|base)\s*:\s*['"]([^'"]+)['"]/);
    if (siteM) {
      const k = siteM[1];
      const v = siteM[2];
      const rf = [];
      if (k === 'site' && /^http:\/\//i.test(v) && !/localhost|127\.0\.0\.1/i.test(v)) {
        const f = {
          severity: 'warning',
          rule: 'FRAMEWORK-HTTP-SITE-URL',
          target: 'site',
          line: lineNo,
          message: `site is set to plaintext http:// (${v}); use https:// for canonical URLs and sitemaps.`,
        };
        rf.push(f);
        addFinding(f.severity, f.rule, f.target, f.line, f.message);
      }
      adapterItems.push({ line: lineNo, role: k, name: k, value: v, status: rf.length ? 'warning' : 'ok', detail: `Canonical ${k} setting` });
      addRow({ line: lineNo, name: k, scope: 'config', kind: 'adapter', value: v, badge: k, raw: clean, attrs: { key: k, value: v }, rowFindings: rf });
      continue;
    }

    // Output / SSR / preset / trailingSlash / prerender
    const outM = clean.match(/^(output|ssr|preset|trailingSlash|prerender)\s*:\s*([^,{]+)/);
    if (outM) {
      const k = outM[1];
      const v = outM[2].replace(/,\s*$/, '').replace(/^['"]|['"]$/g, '').trim();
      adapterItems.push({ line: lineNo, role: k, name: k, value: v, status: 'ok', detail: 'Rendering / deployment mode' });
      addRow({ line: lineNo, name: k, scope: 'render', kind: 'adapter', value: v, badge: k, raw: clean, attrs: { key: k, value: v } });
      continue;
    }

    // CSRF / checkOrigin disabled
    const csrfM = clean.match(/^checkOrigin\s*:\s*(true|false)/);
    if (csrfM) {
      const val = csrfM[1];
      const rf = [];
      if (val === 'false') {
        const f = {
          severity: 'error',
          rule: 'FRAMEWORK-CHECK-ORIGIN-OFF',
          target: 'security.checkOrigin',
          line: lineNo,
          message: 'checkOrigin is set to false, disabling built-in CSRF origin verification for form and action requests.',
        };
        rf.push(f);
        addFinding(f.severity, f.rule, f.target, f.line, f.message);
      } else {
        securityItems.push({ line: lineNo, check: 'FRAMEWORK-CHECK-ORIGIN-ON', target: 'checkOrigin', status: 'ok', detail: 'CSRF origin verification enabled' });
      }
      addRow({ line: lineNo, name: 'checkOrigin', scope: 'security', kind: 'security', value: val, badge: 'security', raw: clean, attrs: { checkOrigin: val }, rowFindings: rf });
      continue;
    }

    // Dev server host exposure
    const hostM = clean.match(/^host\s*:\s*(true|'0\.0\.0\.0'|"0\.0\.0\.0"|'[^']+'|"[^"]+"|false)/);
    if (hostM) {
      const val = hostM[1].replace(/^['"]|['"]$/g, '');
      const rf = [];
      if (val === 'true' || val === '0.0.0.0') {
        const f = {
          severity: 'warning',
          rule: 'FRAMEWORK-DEV-HOST-OPEN',
          target: 'server.host',
          line: lineNo,
          message: `server.host is set to ${val}, exposing the local dev server on all network interfaces.`,
        };
        rf.push(f);
        addFinding(f.severity, f.rule, f.target, f.line, f.message);
      }
      addRow({ line: lineNo, name: 'server.host', scope: 'server', kind: 'security', value: val, badge: 'server', raw: clean, attrs: { host: val }, rowFindings: rf });
      continue;
    }

    // Port
    const portM = clean.match(/^port\s*:\s*(\d+)/);
    if (portM) {
      addRow({ line: lineNo, name: 'server.port', scope: 'server', kind: 'setting', value: portM[1], badge: 'server', raw: clean, attrs: { port: Number(portM[1]) } });
      continue;
    }

    // Sourcemap in build
    const smM = clean.match(/^sourcemap\s*:\s*(true|false|'inline'|"inline"|'hidden'|"hidden")/);
    if (smM) {
      const val = smM[1].replace(/^['"]|['"]$/g, '');
      const rf = [];
      if (val === 'true' || val === 'inline') {
        const f = {
          severity: 'warning',
          rule: 'FRAMEWORK-PROD-SOURCEMAP',
          target: 'build.sourcemap',
          line: lineNo,
          message: `build.sourcemap is ${val}; shipping public sourcemaps exposes original TypeScript/Svelte/Astro source code.`,
        };
        rf.push(f);
        addFinding(f.severity, f.rule, f.target, f.line, f.message);
      }
      addRow({ line: lineNo, name: 'sourcemap', scope: 'build', kind: 'security', value: val, badge: 'build', raw: clean, attrs: { sourcemap: val }, rowFindings: rf });
      continue;
    }

    // CORS wildcard
    const corsM = clean.match(/(['"]?Access-Control-Allow-Origin['"]?\s*:\s*['"]\*['"]|^cors\s*:\s*true)/i);
    if (corsM) {
      const f = {
        severity: 'warning',
        rule: 'FRAMEWORK-CORS-WILDCARD',
        target: 'headers/cors',
        line: lineNo,
        message: 'Wildcard CORS policy detected in framework config; restrict allowed origins in production.',
      };
      addFinding(f.severity, f.rule, f.target, f.line, f.message);
      addRow({ line: lineNo, name: 'cors', scope: 'headers', kind: 'security', value: '*', badge: 'cors', raw: clean, attrs: { cors: '*' }, rowFindings: [f] });
      continue;
    }

    // Inline hardcoded secret / API key
    const secM = clean.match(/^([A-Za-z0-9_]*(?:secret|token|password|apiKey|api_key)[A-Za-z0-9_]*)\s*:\s*['"]([^'"]{6,})['"]/i);
    if (secM && !/process\.env|import\.meta\.env|\$\{/.test(clean)) {
      const k = secM[1];
      const f = {
        severity: 'error',
        rule: 'FRAMEWORK-INLINE-SECRET',
        target: k,
        line: lineNo,
        message: `Hardcoded credential literal found in "${k}"; load secrets from environment variables instead.`,
      };
      addFinding(f.severity, f.rule, f.target, f.line, f.message);
      addRow({ line: lineNo, name: k, scope: 'runtimeConfig', kind: 'security', value: '(redacted literal)', badge: 'secret', raw: `${k}: "***"`, attrs: { key: k, hardcoded: true }, rowFindings: [f] });
      continue;
    }

    // Alias mapping
    const aliasM = clean.match(/^['"](@[^'"]+|\$[^'"]+)['"]\s*:\s*['"]([^'"]+)['"]/);
    if (aliasM) {
      integrationItems.push({ line: lineNo, category: 'alias', name: aliasM[1], value: aliasM[2], status: 'ok', detail: 'Path alias mapping' });
      addRow({ line: lineNo, name: aliasM[1], scope: 'alias', kind: 'integration', value: aliasM[2], badge: 'alias', raw: clean, attrs: { alias: aliasM[1], target: aliasM[2] } });
    }
  }

  // Extract array blocks: integrations, modules, plugins, preprocess
  const arraySpecs = [
    { key: 'integrations', re: /integrations\s*:\s*\[/, cat: 'integration' },
    { key: 'modules', re: /modules\s*:\s*\[/, cat: 'module' },
    { key: 'plugins', re: /plugins\s*:\s*\[/, cat: 'vite-plugin' },
    { key: 'preprocess', re: /preprocess\s*:\s*\[/, cat: 'preprocess' },
  ];
  for (const spec of arraySpecs) {
    const items = extractArrayItems(text, spec.re);
    const m = text.match(spec.re);
    const lineNo = m ? text.slice(0, m.index).split(/\r?\n/).length : 1;
    for (const item of items) {
      const label = item.replace(/^['"]|['"]$/g, '').split('(')[0].trim();
      if (!label || label.length > 80) continue;
      integrationItems.push({ line: lineNo, category: spec.cat, name: label, value: item, status: 'ok', detail: `Configured in ${spec.key}[]` });
      addRow({ line: lineNo, name: label, scope: spec.key, kind: 'integration', value: item, badge: spec.cat, raw: item, attrs: { list: spec.key, expr: item } });
    }
  }

  const findingErrors = findings.filter((f) => f.severity === 'error').length;
  const findingWarnings = findings.filter((f) => f.severity === 'warning').length;

  return {
    meta: { format, fileName, importCount: imports.length },
    totalLines: lines.length,
    rows,
    adapterItems,
    integrationItems,
    securityItems,
    findings,
    stats: {
      rowCount: rows.length,
      adapterCount: adapterItems.length,
      integrationCount: integrationItems.length,
      securityCount: securityItems.length,
      findingErrors,
      findingWarnings,
    },
  };
}

function buildAuditMarkdown(entries) {
  const out = ['# Astro, SvelteKit & Nuxt Config Security Audit', ''];
  let totalErrors = 0;
  let totalWarnings = 0;
  for (const e of entries) {
    totalErrors += e.parsed.stats.findingErrors;
    totalWarnings += e.parsed.stats.findingWarnings;
  }
  out.push(`- **Files audited**: ${entries.length}`);
  out.push(`- **Errors**: ${totalErrors}`);
  out.push(`- **Warnings**: ${totalWarnings}`);
  out.push('');
  for (const e of entries) {
    const p = e.parsed;
    out.push(`## ${e.fileName} (${p.meta.format})`);
    out.push(`Entries: ${p.stats.rowCount} | Adapters/Output: ${p.stats.adapterCount} | Integrations: ${p.stats.integrationCount} | Errors: ${p.stats.findingErrors} | Warnings: ${p.stats.findingWarnings}`);
    out.push('');
    if (!p.findings.length) {
      out.push('_No static security findings._');
    } else {
      out.push('| Line | Severity | Rule | Target | Message |');
      out.push('| ---: | --- | --- | --- | --- |');
      for (const f of p.findings) {
        out.push(`| ${f.line} | ${f.severity} | \`${f.rule}\` | \`${f.target}\` | ${f.message.replace(/\|/g, '\\|')} |`);
      }
    }
    out.push('');
  }
  return out.join('\n');
}

function buildDiffMarkdown(leftName, left, rightName, right) {
  const keyOf = (r) => `${r.scope}::${r.name}`;
  const leftMap = new Map(left.rows.map((r) => [keyOf(r), r]));
  const rightMap = new Map(right.rows.map((r) => [keyOf(r), r]));

  const added = [];
  const removed = [];
  const changed = [];
  for (const [k, r] of rightMap.entries()) {
    if (!leftMap.has(k)) added.push(r);
    else if (leftMap.get(k).value !== r.value) changed.push({ before: leftMap.get(k), after: r });
  }
  for (const [k, r] of leftMap.entries()) {
    if (!rightMap.has(k)) removed.push(r);
  }

  return [
    `# Framework Config Diff: ${leftName} vs ${rightName}`,
    '',
    `- **Baseline**: ${leftName} (${left.meta.format}, ${left.rows.length} entries)`,
    `- **Target**: ${rightName} (${right.meta.format}, ${right.rows.length} entries)`,
    `- **Added**: ${added.length} | **Removed**: ${removed.length} | **Changed**: ${changed.length}`,
    '',
    '## Added Entries',
    added.length ? added.map((r) => `- \`${r.scope}.${r.name}\` = \`${r.value}\``).join('\n') : '_None_',
    '',
    '## Removed Entries',
    removed.length ? removed.map((r) => `- \`${r.scope}.${r.name}\` = \`${r.value}\``).join('\n') : '_None_',
    '',
    '## Changed Entries',
    changed.length ? changed.map((c) => `- \`${c.after.scope}.${c.after.name}\`: \`${c.before.value}\` -> \`${c.after.value}\``).join('\n') : '_None_',
    '',
  ].join('\n');
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildInventoryCsv(parsed) {
  const lines = ['line,format,category,scope,name,value,status,risk,errors,warnings'];
  for (const r of parsed.rows) {
    lines.push([
      r.line,
      parsed.meta.format,
      r.kind,
      r.scope,
      r.name,
      r.value,
      r.security,
      r.risk,
      r.errorCount,
      r.warningCount,
    ].map(csvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function buildInventoryMarkdown(parsed, fileName) {
  const out = [
    `# Framework Config Inventory: ${fileName}`,
    '',
    `- **Format**: ${parsed.meta.format}`,
    `- **Total lines**: ${parsed.totalLines}`,
    `- **Entries**: ${parsed.stats.rowCount}`,
    `- **Errors**: ${parsed.stats.findingErrors} | **Warnings**: ${parsed.stats.findingWarnings}`,
    '',
    '| Line | Category | Scope | Name | Value | Status |',
    '| ---: | --- | --- | --- | --- | --- |',
  ];
  for (const r of parsed.rows) {
    out.push(`| ${r.line} | ${r.kind} | \`${r.scope}\` | \`${r.name}\` | \`${String(r.value).replace(/\|/g, '\\|')}\` | ${r.security} |`);
  }
  out.push('');
  return out.join('\n');
}

module.exports = {
  detectFormat,
  parseAstroSvelteConfig,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryCsv,
  buildInventoryMarkdown,
};
