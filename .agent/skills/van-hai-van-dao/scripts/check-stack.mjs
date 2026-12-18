#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(scriptDir, "..");
const repoRoot = resolve(process.argv[2] ?? process.cwd());
const lock = JSON.parse(readFileSync(join(skillDir, "stack.lock.json"), "utf8"));
const errors = [];
const warnings = [];

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor !== lock.runtime.nodeMajor) {
  errors.push(`Node major is ${nodeMajor}; required ${lock.runtime.nodeMajor}.`);
}

for (const file of lock.forbiddenLockfiles) {
  if (existsSync(join(repoRoot, file))) errors.push(`Forbidden lockfile found: ${file}`);
}

const packageJsonPath = join(repoRoot, "package.json");
if (!existsSync(packageJsonPath)) {
  warnings.push("package.json not found yet; scaffold has not happened.");
} else {
  const pkg = JSON.parse(readFileSync(packageJsonPath, "utf8"));
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  for (const group of ["apps", "packages"]) {
    const groupDir = join(repoRoot, group);
    if (!existsSync(groupDir)) continue;
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const wsPath = join(groupDir, entry.name, "package.json");
      if (!existsSync(wsPath)) continue;
      const ws = JSON.parse(readFileSync(wsPath, "utf8"));
      Object.assign(deps, ws.dependencies ?? {}, ws.devDependencies ?? {});
    }
  }
  const expectedPm = `npm@${lock.runtime.packageManagerVersion}`;
  if (lock.runtime.packageManagerVersion && pkg.packageManager !== expectedPm) {
    errors.push(`packageManager must be ${expectedPm}, found ${pkg.packageManager ?? "(missing)"}.`);
  }
  for (const [name, version] of Object.entries(deps)) {
    if (version === "*") continue; // workspace nội bộ
    if (/^[~^><=]/.test(version) || version === "latest") {
      errors.push(`${name} must be exact-pinned, found ${version}.`);
    }
  }

  for (const name of lock.forbiddenDependencies) {
    if (deps[name]) errors.push(`Forbidden dependency: ${name}@${deps[name]}`);
  }

  for (const name of lock.requiredExactPinsAfterScaffold) {
    const version = deps[name];
    if (!version) continue;
    if (/^[~^><=*]/.test(version) || version === "latest") {
      errors.push(`${name} must be exact-pinned, found ${version}.`);
    }
  }

  if (deps.next && deps.next !== lock.baseline.next) {
    warnings.push(`next is ${deps.next}; baseline is ${lock.baseline.next}. Confirm an approved upgrade updated stack.lock.json.`);
  }
  if (deps.three && deps.three !== lock.baseline.three) {
    warnings.push(`three is ${deps.three}; baseline is ${lock.baseline.three}. Confirm an approved upgrade updated stack.lock.json.`);
  }
}

if (!existsSync(join(repoRoot, lock.runtime.lockfile))) {
  warnings.push(`${lock.runtime.lockfile} not found yet; required after scaffold.`);
}

for (const warning of warnings) console.warn(`WARN: ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`ERROR: ${error}`);
  process.exit(1);
}
console.log("Stack check passed.");
