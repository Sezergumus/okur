// SPDX-License-Identifier: AGPL-3.0-only
// CLI: pnpm site:sync [--file okur.yml]
// Upsert-only synchronization from okur.yml into PostgreSQL sites table.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { closePools } from "@/db/client";
import { runMigrations } from "@/db/migrate";
import { syncSitesUpsertOnly } from "@/db/sites";
import { parseOkurYaml } from "@/lib/okur-yaml";

const currentDir =
  typeof __dirname === "string" ? __dirname : path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, "../../../..");

function resolveConfigPath(argv: string[]): string | null {
  let explicit: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--file" || argv[i] === "-f") {
      explicit = argv[++i];
    }
  }
  const envFile = process.env.OKUR_CONFIG_FILE?.trim();
  const chosen = explicit || envFile;
  if (chosen) {
    const fromCwd = path.resolve(process.cwd(), chosen);
    if (fs.existsSync(fromCwd)) return fromCwd;
    const fromRoot = path.resolve(repoRoot, chosen);
    if (fs.existsSync(fromRoot)) return fromRoot;
    throw new Error(`Config file not found: ${chosen}`);
  }

  const candidates = [
    path.join(process.cwd(), "okur.yml"),
    path.join(process.cwd(), "okur.yaml"),
    path.join(repoRoot, "okur.yml"),
    path.join(repoRoot, "okur.yaml"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(`Usage: pnpm site:sync [--file path/to/okur.yml]

Upserts sites defined in okur.yml into PostgreSQL.
Never deletes existing sites from the database (protects historical analytics).`);
    return;
  }

  const configPath = resolveConfigPath(argv);
  if (!configPath) {
    console.error(
      "No okur.yml (or okur.yaml) found. Copy okur.example.yml to okur.yml or pass --file <path>."
    );
    process.exitCode = 1;
    return;
  }

  const raw = fs.readFileSync(configPath, "utf8");
  const parsed = parseOkurYaml(raw);
  if (!parsed.ok) {
    console.error(`Invalid configuration in ${configPath}:`);
    for (const err of parsed.errors) {
      console.error(`  - ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  await runMigrations();
  const report = await syncSitesUpsertOnly(parsed.sites);

  console.log(`Synced ${parsed.sites.length} site(s) from ${configPath} (upsert-only):`);
  if (report.created.length > 0) console.log(`  Created:   ${report.created.join(", ")}`);
  if (report.updated.length > 0) console.log(`  Updated:   ${report.updated.join(", ")}`);
  if (report.unchanged.length > 0) console.log(`  Unchanged: ${report.unchanged.join(", ")}`);
  if (report.untouchedDbSites.length > 0) {
    console.log(
      `  Preserved in DB (not in file, never auto-deleted): ${report.untouchedDbSites.join(", ")}`
    );
  }
}

main()
  .catch((err) => {
    console.error("Site sync failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePools());
