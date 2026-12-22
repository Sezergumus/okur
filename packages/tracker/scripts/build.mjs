// SPDX-License-Identifier: MIT
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import esbuild from "esbuild";

const MAX_GZIP_BYTES = 3072; // 3 KB budget

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");
const entryPoint = path.resolve(pkgRoot, "src/index.ts");
const outDir = path.resolve(pkgRoot, "dist");
const outFile = path.resolve(outDir, "okur.js");

fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: [entryPoint],
  outfile: outFile,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  legalComments: "none",
  banner: {
    js: "/* SPDX-License-Identifier: MIT | Okur Analytics tracker */",
  },
});

const raw = fs.readFileSync(outFile);
const gzipped = zlib.gzipSync(raw, { level: 9 });

console.log(
  `Built dist/okur.js: ${raw.length} B raw, ${gzipped.length} B gzip (budget: < ${MAX_GZIP_BYTES} B)`
);

if (gzipped.length >= MAX_GZIP_BYTES) {
  console.error(
    `Size budget exceeded: ${gzipped.length} B gzip >= ${MAX_GZIP_BYTES} B`
  );
  process.exit(1);
}
