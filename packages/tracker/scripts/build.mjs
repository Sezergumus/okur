// SPDX-License-Identifier: MIT
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import esbuild from "esbuild";

const MAX_GZIP_BYTES = 3072; // 3 KB budget for the drop-in browser script

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");
const outDir = path.resolve(pkgRoot, "dist");

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// 1. Standalone IIFE browser script (served at /okur.js by the collector)
const iifeOut = path.resolve(outDir, "okur.js");
await esbuild.build({
  entryPoints: [path.resolve(pkgRoot, "src/browser.ts")],
  outfile: iifeOut,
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

const raw = fs.readFileSync(iifeOut);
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

// 2. ESM programmatic entry points (okur, okur/auto)
await esbuild.build({
  entryPoints: {
    index: path.resolve(pkgRoot, "src/index.ts"),
    auto: path.resolve(pkgRoot, "src/auto.ts"),
  },
  outdir: outDir,
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  legalComments: "none",
  banner: {
    js: "/* SPDX-License-Identifier: MIT | Okur Analytics tracker */",
  },
});

// 3. Optional React & Next.js client helper entry points (react is externalized)
await esbuild.build({
  entryPoints: {
    react: path.resolve(pkgRoot, "src/react.tsx"),
    next: path.resolve(pkgRoot, "src/next.tsx"),
  },
  outdir: outDir,
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["es2020"],
  jsx: "automatic",
  external: ["react", "react/jsx-runtime"],
  minify: true,
  legalComments: "none",
  banner: {
    js: '"use client";\n/* SPDX-License-Identifier: MIT | Okur Analytics tracker */',
  },
});

// 4. Emit TypeScript declaration files (.d.ts) using node + typescript/bin/tsc (space-safe on Windows/POSIX)
const require = createRequire(import.meta.url);
const tscScript = require.resolve("typescript/bin/tsc");
execFileSync(process.execPath, [tscScript, "-p", path.resolve(pkgRoot, "tsconfig.build.json")], {
  cwd: pkgRoot,
  stdio: "inherit",
});
