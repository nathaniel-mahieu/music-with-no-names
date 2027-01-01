import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const outputDirectory = join(process.cwd(), "dist", "client");
const projectPath = "/music-with-no-names";
async function rewriteAssetPaths(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await rewriteAssetPaths(path);
      continue;
    }
    if (!/\.(?:html|js|rsc)$/.test(entry.name)) continue;
    const source = await readFile(path, "utf8");
    const rewritten = source
      .replace(/(?<!music-with-no-names)\/assets\//g, `${projectPath}/assets/`)
      .replaceAll('"assets/', `"${projectPath.slice(1)}/assets/`)
      .replaceAll("'assets/", `'${projectPath.slice(1)}/assets/`);
    if (rewritten !== source) await writeFile(path, rewritten);
  }
}

async function prepareKioskWorker() {
  const directory = join(outputDirectory, "sound-finder", "kiosk");
  const html = await readFile(join(directory, "index.html"), "utf8");
  // Vinext modulepreloads the route's dependency graph in its exported HTML.
  const assets = [...new Set(html.match(/\/music-with-no-names\/assets\/[\w.-]+\.(?:js|css)\b/g))];
  if (!assets.some((path) => path.endsWith(".js")) || !assets.some((path) => path.endsWith(".css"))) {
    throw new Error("Missing Sound Finder kiosk scripts or styles in the Pages export.");
  }
  const revision = createHash("sha256").update(html).digest("base64");
  const worker = await readFile(new URL("./kiosk-worker.js", import.meta.url), "utf8");
  await writeFile(join(directory, "sw.js"), `self.kioskBuild = ${JSON.stringify({ revision, assets })};\n${worker}`);
}

await rewriteAssetPaths(outputDirectory);
await prepareKioskWorker();
await writeFile(join(outputDirectory, ".nojekyll"), "");
