import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

type LicensePolicy = {
  allowedLicenseExpressions: string[];
  reviewedPackageOverrides: Record<string, string>;
};

type PackageMetadata = {
  name?: unknown;
  version?: unknown;
  license?: unknown;
};

type BunLockfile = {
  packages: Record<string, [string, ...unknown[]]>;
};

const policy = JSON.parse(
  readFileSync("config/license-policy.json", "utf8"),
) as LicensePolicy;
const lockfile = JSON.parse(
  readFileSync("bun.lock", "utf8").replace(/,\s*([}\]])/g, "$1"),
) as BunLockfile;
const lockedPackages = new Set(
  Object.values(lockfile.packages).map(([packageId]) => packageId),
);
const allowed = new Set(policy.allowedLicenseExpressions);
const packages = new Map<string, string>();
const violations: string[] = [];

function inspectPackage(packageDirectory: string) {
  const manifestPath = join(packageDirectory, "package.json");
  if (!existsSync(manifestPath)) return;

  const metadata = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as PackageMetadata;
  if (
    typeof metadata.name !== "string" ||
    typeof metadata.version !== "string"
  ) {
    return;
  }

  const packageId = `${metadata.name}@${metadata.version}`;
  if (!lockedPackages.has(packageId)) return;
  if (packages.has(packageId)) return;

  const declaredLicense =
    typeof metadata.license === "string" && metadata.license.trim()
      ? metadata.license.trim()
      : "UNKNOWN";
  const effectiveLicense =
    policy.reviewedPackageOverrides[packageId] ?? declaredLicense;

  packages.set(packageId, effectiveLicense);
  if (!allowed.has(effectiveLicense)) {
    violations.push(`${packageId}: ${effectiveLicense}`);
  }

  const nestedNodeModules = join(packageDirectory, "node_modules");
  if (existsSync(nestedNodeModules)) inspectNodeModules(nestedNodeModules);
}

function inspectNodeModules(nodeModulesDirectory: string) {
  for (const entry of readdirSync(nodeModulesDirectory, {
    withFileTypes: true,
  })) {
    if (entry.name.startsWith(".")) continue;
    const entryPath = join(nodeModulesDirectory, entry.name);

    if (entry.name.startsWith("@")) {
      if (!entry.isDirectory()) continue;
      for (const scopedPackage of readdirSync(entryPath, {
        withFileTypes: true,
      })) {
        if (scopedPackage.isDirectory() || scopedPackage.isSymbolicLink()) {
          inspectPackage(join(entryPath, scopedPackage.name));
        }
      }
      continue;
    }

    if (entry.isDirectory() || entry.isSymbolicLink())
      inspectPackage(entryPath);
  }
}

if (!existsSync("node_modules")) {
  console.error(
    "node_modules is missing. Run bun install --frozen-lockfile first.",
  );
  process.exit(1);
}

inspectNodeModules("node_modules");

if (packages.size === 0) {
  console.error(
    "No installed packages found. Run bun install --frozen-lockfile first.",
  );
  process.exit(1);
}

if (violations.length > 0) {
  console.error("Dependency license policy violations:");
  for (const violation of violations.sort()) console.error(`- ${violation}`);
  console.error(
    "Remove the dependency or add an exact reviewed package override after provenance review.",
  );
  process.exit(1);
}

console.log(
  `Checked ${packages.size} installed package versions against the license policy.`,
);
