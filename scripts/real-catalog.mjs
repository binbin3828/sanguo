import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadCatalog } from '../src/game/GameData.js';

// Node lacks DOMParser. Use the standard XML parser for the DOM adapter and
// let the game's loader construct every scenario, officer, item and city.
export async function realCatalog() {
  const path = fileURLToPath(new URL('../data/dat.xml', import.meta.url));
  const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const root = JSON.parse(execFileSync(python, ['-X', 'utf8', '-c', `
import json, sys, xml.etree.ElementTree as ET
def node(element):
    return [element.tag, element.attrib, list(map(node, element))]
print(json.dumps(node(ET.parse(sys.argv[1]).getroot()), ensure_ascii=False))
`, path], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }));
  const element = ([tagName, attrs, children]) => ({
    tagName, children: children.map(element), getAttribute: key => attrs[key] ?? null
  });
  const fetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, text: async () => root });
  globalThis.DOMParser = class {
    parseFromString(value) { return { documentElement: element(value), querySelector: () => null }; }
  };
  try { return await loadCatalog(); }
  finally { globalThis.fetch = fetch; delete globalThis.DOMParser; }
}
