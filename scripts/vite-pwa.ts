/// <reference types="node" />
// Plugin Vite (M7) : génère dist/sw.js à partir de src/pwa/sw-template.js avec la liste des
// fichiers produits par le build (+ ceux de public/) et une version qui change avec leur contenu.
// Pas de dépendance (vite-plugin-pwa / Workbox) : un seul cache, une seule stratégie (décision 24).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

function listFiles(dir: string, root = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.name.startsWith('.')) return [];
    return entry.isDirectory()
      ? listFiles(path, root)
      : [relative(root, path).split(sep).join('/')];
  });
}

export function serviceWorker(templatePath: string): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'basket-board:service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle(_, bundle) {
      const hash = createHash('sha256');
      const built = Object.keys(bundle)
        .filter((f) => !f.endsWith('.map'))
        .sort();
      for (const name of built) {
        const item = bundle[name]!;
        hash.update(name);
        hash.update(item.type === 'chunk' ? item.code : item.source);
      }
      const publicDir = config.publicDir;
      const copied = publicDir ? listFiles(publicDir).sort() : [];
      for (const name of copied) {
        hash.update(name);
        hash.update(readFileSync(join(publicDir, name)));
      }
      const assets = [...new Set(['index.html', ...built, ...copied])].filter((f) => f !== 'sw.js');
      const source = readFileSync(templatePath, 'utf8')
        .replace('= self.__VERSION__;', `= ${JSON.stringify(hash.digest('hex').slice(0, 12))};`)
        .replace('= self.__ASSETS__;', `= ${JSON.stringify(assets)};`);
      if (/=\s*self\.__[A-Z]+__/.test(source)) this.error('sw-template.js : marqueur non remplacé');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}
