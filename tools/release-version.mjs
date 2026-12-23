// Decides whether a push to main is a new release. The release workflow runs it on every push to main.
//   git ls-remote --tags origin | node tools/release-version.mjs
// Prints `version=X.Y.Z` and `release=true|false` for $GITHUB_OUTPUT; the reason goes to stderr.
// A new version is one in module.json that is higher than every released tag. It must have a CHANGELOG section.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const parse = v => /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? ""))?.slice(1).map(Number) ?? null;
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The released versions in the output of `git ls-remote --tags`. */
export const releasedVersions = text => [...String(text ?? "").matchAll(/refs\/tags\/v(\d+\.\d+\.\d+)(?:\^\{\})?$/gm)].map(m => m[1]);

export function decide({ version, released, changelog }) {
  const wanted = parse(version);
  if (!wanted) throw new Error(`module.json version "${version}" is not X.Y.Z`);
  if (released.includes(version)) return { version, release: false, reason: `v${version} is already released` };
  const highest = released.map(parse).sort(compare).at(-1);
  if (highest && compare(wanted, highest) < 0)
    return { version, release: false, reason: `module.json says ${version}, but v${highest.join(".")} is already released` };
  if (!changelog.split("\n").some(line => line.startsWith(`## [${version}]`)))
    throw new Error(`CHANGELOG.md has no "## [${version}]" section, so ${version} is not released`);
  return { version, release: true, reason: `releasing v${version}` };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { version } = JSON.parse(readFileSync("module.json", "utf8"));
  const result = decide({ version, released: releasedVersions(readFileSync(0, "utf8")), changelog: readFileSync("CHANGELOG.md", "utf8") });
  console.error(result.reason);
  console.log(`version=${result.version}\nrelease=${result.release}`);
}
