// Module hooks so Node's built-in runner can load the TypeScript sources the way Next does:
// "@/x" → src/x(.ts|.tsx|/index.ts), "server-only" → empty stub, "vitest" → small compatible shim.
import { existsSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const withExt = (p) => [p, `${p}.ts`, `${p}.tsx`, path.join(p, "index.ts")].find((c) => existsSync(c) && !c.endsWith(path.sep));

export async function resolve(specifier, context, next) {
  if (specifier === "server-only") return { url: pathToFileURL(path.join(root, "tests/server-only-stub.ts")).href, shortCircuit: true };
  if (specifier === "vitest") return { url: pathToFileURL(path.join(root, "tests/node/vitest-shim.mjs")).href, shortCircuit: true };
  // next/headers, next/cache…: CommonJS entry files without an "exports" map (Node needs the extension)
  if (/^next\/[a-z-]+$/.test(specifier)) return next(`${specifier}.js`, context);
  if (specifier.startsWith("@/")) {
    const file = withExt(path.join(root, "src", specifier.slice(2)));
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    const base = path.dirname(fileURLToPath(context.parentURL));
    const file = withExt(path.resolve(base, specifier));
    if (file && !/\.(m?js|json)$/.test(specifier)) return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  return next(specifier, context);
}
