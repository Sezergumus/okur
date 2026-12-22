// SPDX-License-Identifier: AGPL-3.0-only
// CLI: pnpm site:add [--id slug --name "My Blog" --domains example.com,www.example.com --wpm 230 --section blog:Blog:/blog:article]
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { closePools } from "@/db/client";
import { runMigrations } from "@/db/migrate";
import { upsertSite } from "@/db/sites";
import { validateSiteInput, type SiteSectionConfig } from "@/lib/site-config";

interface CliArgs {
  id?: string;
  name?: string;
  domains: string[];
  wpm?: string;
  sections: SiteSectionConfig[];
  articlePrefixes: string[];
  help: boolean;
}

function parseSectionSpec(spec: string): SiteSectionConfig {
  const parts = spec.split(":");
  if (parts.length < 3) {
    throw new Error(
      `Invalid --section "${spec}". Expected format: id:Label:/prefix or id:Label:/prefix:article`
    );
  }
  const [id, label, prefix, flag] = parts;
  return {
    id: id ?? "",
    label: label ?? "",
    prefix: prefix ?? "",
    ...(flag === "article" || flag === "true" ? { isArticle: true } : {}),
  };
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { domains: [], sections: [], articlePrefixes: [], help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!;
    if (token === "--help" || token === "-h") {
      args.help = true;
    } else if (token === "--id") {
      args.id = argv[++i];
    } else if (token === "--name") {
      args.name = argv[++i];
    } else if (token === "--domains" || token === "--domain") {
      const val = argv[++i] ?? "";
      args.domains.push(...val.split(/[\s,]+/).filter(Boolean));
    } else if (token === "--wpm") {
      args.wpm = argv[++i];
    } else if (token === "--section") {
      const val = argv[++i] ?? "";
      args.sections.push(parseSectionSpec(val));
    } else if (token === "--article-prefix") {
      const val = argv[++i];
      if (val) args.articlePrefixes.push(val);
    }
  }
  return args;
}

function printUsage(): void {
  console.log(`Usage: pnpm site:add [options]

Options:
  --id <slug>                        Site ID (e.g. my-blog)
  --name <name>                      Display name (e.g. "My Technical Blog")
  --domains <d1,d2>                  Allowed domains (supports *.example.com, localhost)
  --wpm <number>                     Reading speed in WPM (default 230, range 80-600)
  --section <id:Label:/prefix[:article]>  Add a section filter (repeatable)
  --article-prefix </prefix>         Extra path prefix treated as articles (repeatable)
  -h, --help                         Show this help

Run with no flags for interactive mode.`);
}

async function promptMissing(args: CliArgs): Promise<CliArgs> {
  const rl = readline.createInterface({ input, output });
  try {
    const id = args.id ?? (await rl.question("Site ID (slug, e.g. my-blog): ")).trim();
    const name = args.name ?? (await rl.question("Site name (e.g. My Technical Blog): ")).trim();
    let domains = args.domains;
    if (domains.length === 0) {
      const raw = await rl.question("Allowed domains (comma-separated, e.g. example.com, www.example.com): ");
      domains = raw.split(/[\s,]+/).filter(Boolean);
    }
    const wpm = args.wpm ?? ((await rl.question("Reading speed WPM [230]: ")).trim() || "230");
    return { ...args, id, name, domains, wpm };
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.help) {
    printUsage();
    return;
  }

  const finalArgs = !parsed.id || !parsed.name || parsed.domains.length === 0
    ? await promptMissing(parsed)
    : parsed;

  const validated = validateSiteInput({
    id: finalArgs.id,
    name: finalArgs.name,
    domains: finalArgs.domains,
    readingWpm: finalArgs.wpm,
    sections: finalArgs.sections,
    articlePrefixes: finalArgs.articlePrefixes,
  });

  if (!validated.ok) {
    console.error(`Validation error: ${validated.error}`);
    process.exitCode = 1;
    return;
  }

  await runMigrations();
  const { site, created } = await upsertSite(validated.site);
  const collectorHost = process.env.OKUR_COLLECTOR_HOST?.trim() || "analytics.example.com";
  const primaryDomain = site.domains.find((d) => !d.startsWith("*.")) ?? site.domains[0] ?? "example.com";

  console.log(`${created ? "Created" : "Updated"} site "${site.id}" (${site.name}).`);
  console.log(`  Domains:     ${site.domains.join(", ")}`);
  console.log(`  Reading WPM: ${site.config.readingWpm}`);
  if (site.config.sections.length > 0) {
    console.log(
      `  Sections:    ${site.config.sections.map((s) => `${s.label} (${s.prefix})`).join(", ")}`
    );
  }
  console.log("\nAdd this snippet to <head>:");
  console.log(
    `  <script defer src="https://${collectorHost}/okur.js" data-site="${site.id}"></script>`
  );
  console.log(`\nExclude your own browser:\n  https://${primaryDomain}/?notrack=1`);
}

main()
  .catch((err) => {
    console.error("Failed to save site:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => closePools());
