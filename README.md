# Astro & Svelte Config Viewer for VS Code

Inspect `astro.config.mjs`, `astro.config.ts`, `svelte.config.js`, `svelte.config.ts` and `nuxt.config.ts` in VS Code without running Node, Vite, Astro, SvelteKit or Nuxt or making any network requests. Framework configs often hide disabled CSRF origin checks (`checkOrigin: false`), `@sveltejs/adapter-auto` left in production, exposed dev server hosts (`host: '0.0.0.0'`), public production sourcemaps, plaintext `http://` site URLs or hardcoded runtime secrets. This extension parses meta-framework configuration files statically in plain JavaScript with zero cloud calls.

![Astro & Svelte Config Viewer showing adapter target, integrations, plugins and static security findings](images/screenshot.png)

## What it opens

- `astro.config.mjs`, `astro.config.ts`, `astro.config.js` and `astro.config.cjs` configs (adapter imports, output mode, site URL, integrations, Vite plugins and security settings).
- `svelte.config.js`, `svelte.config.mjs` and `svelte.config.ts` configs (SvelteKit adapter, preprocessors, CSRF `checkOrigin`, aliases and kit options).
- `nuxt.config.ts`, `nuxt.config.js` and `nuxt.config.mjs` configs (SSR mode, Nitro preset, modules, runtimeConfig secret checks and build sourcemaps).
- Any matching file via the Command Palette or Explorer context menu (Open in Astro & Svelte Config Viewer).
- Nothing to install, no Node or framework CLI invoked, no cloud or network calls.

## The free part

- Config summary bar: shows format (`Astro Config`, `SvelteKit Config` or `Nuxt Config`), line count, entry count, adapter and output settings, integrations, security checks and static findings.
- Entries table: lists every adapter, integration, plugin, alias, server option or security directive with scope, value and finding status.
- Adapters & Output view: summarizes deployment adapters, `output` or `ssr` modes, Nitro presets and canonical `site` or `base` URLs.
- Integrations & Plugins view: maps Astro `integrations`, Svelte `preprocess`, Nuxt `modules`, Vite `plugins` and path aliases.
- Security Audit view: flags disabled `checkOrigin`, open `server.host`, production `sourcemap: true`, `@sveltejs/adapter-auto`, plaintext `http://` site URLs, wildcard CORS and hardcoded secret literals.

## The Pro tools, with 1 free try

Pro adds the audit, diff and export steps: generate a Markdown adapter, integration, SSR and security audit for one framework config or a folder, compare two framework configs in Markdown, or export Markdown and CSV inventories locally. Your first try of each Pro tool is free. Zovo Pro is USD 19 once, and the team licence is USD 59.

## Why not plain text

Production Astro, SvelteKit and Nuxt configs grow into nested Vite, adapter and route-rule objects where a disabled `checkOrigin: false` or an open `host: '0.0.0.0'` is easy to overlook. A local visual inspector puts adapters, integrations and security checks on one screen.

## More tools by Zovo

See full docs and install options at [vscode.zovo.one/extensions/zovo-astro-svelte-config-viewer/](https://vscode.zovo.one/extensions/zovo-astro-svelte-config-viewer/), browse all Zovo VS Code extensions at [vscode.zovo.one](https://vscode.zovo.one/), or explore [Zovo Pro](https://vscode.zovo.one/pro/).
