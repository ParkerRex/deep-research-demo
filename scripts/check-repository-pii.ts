#!/usr/bin/env bun

import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const EMAIL_PATTERN =
  /[a-z0-9.!#$%&'*+/=?^_`{|}~[\]-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})/gi;
const URL_PATTERN = /https?:\/\/[^\s"'<>`)}\]]+/gi;
const PERSONAL_FIELD_PATTERN =
  /["']?(phone|phoneNumber|mobile|streetAddress|postalAddress|linkedin|linkedinUrl|personalWebsite)["']?\s*[:=]\s*(["'`])([^"'`]+)\2/gi;

const RESERVED_DOMAINS = [
  "example.com",
  "example.net",
  "example.org",
  "example",
  "invalid",
  "localhost",
  "test",
];

const SERVICE_EMAIL_DOMAINS = new Set([
  "bun.sh",
  "cloudflare.com",
  "github.com",
  "google.com",
  "neon.tech",
  "nextjs.org",
  "npmjs.com",
  "openai.com",
  "react.dev",
  "users.noreply.github.com",
  "vercel.com",
]);

const SERVICE_EMAIL_LOCAL_PARTS = new Set([
  "actions",
  "admin",
  "bot",
  "contact",
  "hello",
  "info",
  "no-reply",
  "noreply",
  "opensource",
  "oss",
  "privacy",
  "security",
  "support",
  "team",
]);

const SERVICE_URL_DOMAINS = [
  "bun.sh",
  "cloudflare.com",
  "developer.mozilla.org",
  "github.com",
  "gitlab.com",
  "google.com",
  "neon.tech",
  "nextjs.org",
  "nodejs.org",
  "npmjs.com",
  "openai.com",
  "react.dev",
  "typescriptlang.org",
  "vercel.com",
  "w3.org",
];

const SYNTHETIC_MARKERS = [
  "acme",
  "contoso",
  "demo",
  "example",
  "fake",
  "jane-doe",
  "john-doe",
  "placeholder",
  "sample",
  "test",
];

export type FindingCode =
  | "EMAIL"
  | "PERSONAL_PROFILE_URL"
  | "PERSONAL_PHONE"
  | "PERSONAL_ADDRESS"
  | "PERSONAL_WEBSITE";

export interface TextFinding {
  code: FindingCode;
  line: number;
}

interface Finding extends TextFinding {
  file: string;
  revision: string;
}

interface GitTreeEntry {
  oid: string;
  path: string;
}

function isDomainOrSubdomain(domain: string, allowedDomain: string): boolean {
  return domain === allowedDomain || domain.endsWith(`.${allowedDomain}`);
}

function isReservedDomain(domain: string): boolean {
  return RESERVED_DOMAINS.some((allowedDomain) =>
    isDomainOrSubdomain(domain, allowedDomain),
  );
}

function isAllowedEmail(email: string): boolean {
  const separator = email.lastIndexOf("@");
  const localPart = email.slice(0, separator).toLowerCase();
  const domain = email.slice(separator + 1).toLowerCase();

  if (isReservedDomain(domain)) {
    return true;
  }

  if (domain === "users.noreply.github.com") {
    return true;
  }

  const mailbox = localPart.split("+", 1)[0];
  return (
    SERVICE_EMAIL_DOMAINS.has(domain) && SERVICE_EMAIL_LOCAL_PARTS.has(mailbox)
  );
}

function isAllowedServiceUrl(url: URL): boolean {
  const hostname = url.hostname.toLowerCase();
  return (
    isReservedDomain(hostname) ||
    SERVICE_URL_DOMAINS.some((domain) => isDomainOrSubdomain(hostname, domain))
  );
}

function hasSyntheticMarker(value: string): boolean {
  const normalized = value.toLowerCase();
  return SYNTHETIC_MARKERS.some((marker) => normalized.includes(marker));
}

function personalProfileFinding(value: string): FindingCode | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean);

  if (
    hostname === "linkedin.com" &&
    segments[0]?.toLowerCase() === "in" &&
    segments[1] &&
    !hasSyntheticMarker(segments[1])
  ) {
    return "PERSONAL_PROFILE_URL";
  }

  if (
    hostname === "github.com" &&
    segments.length === 1 &&
    !hasSyntheticMarker(segments[0])
  ) {
    return "PERSONAL_PROFILE_URL";
  }

  if (
    (hostname === "x.com" || hostname === "twitter.com") &&
    segments.length === 1 &&
    !hasSyntheticMarker(segments[0])
  ) {
    return "PERSONAL_PROFILE_URL";
  }

  return null;
}

function personalFieldFinding(
  field: string,
  value: string,
): FindingCode | null {
  if (hasSyntheticMarker(value)) {
    return null;
  }

  const normalizedField = field.toLowerCase();
  if (
    normalizedField === "phone" ||
    normalizedField === "phonenumber" ||
    normalizedField === "mobile"
  ) {
    const digits = value.replace(/\D/g, "");
    if (digits.length >= 7 && !/55501\d{2}$/.test(digits)) {
      return "PERSONAL_PHONE";
    }
    return null;
  }

  if (
    normalizedField === "streetaddress" ||
    normalizedField === "postaladdress"
  ) {
    if (
      /^\s*(?:123|456)\s+(?:example|main|test)\s+(?:avenue|ave|road|rd|street|st)\.?\s*$/i.test(
        value,
      )
    ) {
      return null;
    }

    if (
      /^\s*\d+\s+[a-z0-9.' -]+\s(?:avenue|ave|boulevard|blvd|court|ct|drive|dr|lane|ln|road|rd|street|st)\.?\s*$/i.test(
        value,
      )
    ) {
      return "PERSONAL_ADDRESS";
    }
    return null;
  }

  const profileFinding = personalProfileFinding(value);
  if (profileFinding) {
    return profileFinding;
  }

  if (normalizedField === "personalwebsite") {
    try {
      return isAllowedServiceUrl(new URL(value)) ? null : "PERSONAL_WEBSITE";
    } catch {
      return null;
    }
  }

  return null;
}

export function scanText(text: string): TextFinding[] {
  const findings: TextFinding[] = [];
  const seen = new Set<string>();

  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const lineNumber = index + 1;

    for (const match of line.matchAll(EMAIL_PATTERN)) {
      if (!isAllowedEmail(match[0])) {
        const key = `EMAIL:${lineNumber}`;
        if (!seen.has(key)) {
          findings.push({ code: "EMAIL", line: lineNumber });
          seen.add(key);
        }
      }
    }

    for (const match of line.matchAll(URL_PATTERN)) {
      const code = personalProfileFinding(match[0]);
      if (code) {
        const key = `${code}:${lineNumber}`;
        if (!seen.has(key)) {
          findings.push({ code, line: lineNumber });
          seen.add(key);
        }
      }
    }

    for (const match of line.matchAll(PERSONAL_FIELD_PATTERN)) {
      const code = personalFieldFinding(match[1], match[3]);
      if (code) {
        const key = `${code}:${lineNumber}`;
        if (!seen.has(key)) {
          findings.push({ code, line: lineNumber });
          seen.add(key);
        }
      }
    }
  }

  return findings;
}

function decodeText(buffer: Buffer): string | null {
  if (buffer.subarray(0, 8_192).includes(0)) {
    return null;
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return null;
  }
}

function scanBuffer(buffer: Buffer, revision: string, file: string): Finding[] {
  const text = decodeText(buffer);
  if (text === null) {
    return [];
  }

  return scanText(text).map((finding) => ({
    ...finding,
    revision,
    file,
  }));
}

export function formatFinding(finding: Finding): string {
  return `${finding.code}\trevision=${finding.revision}\tfile=${finding.file}\tline=${finding.line}`;
}

function runGit(repoRoot: string, args: string[]): Buffer {
  const result = spawnSync("git", ["-C", repoRoot, ...args], {
    encoding: "buffer",
    maxBuffer: 64 * 1024 * 1024,
  });

  if (result.status !== 0) {
    throw new Error(`git ${args[0]} failed with exit code ${result.status}`);
  }

  return result.stdout;
}

function repositoryRoot(): string {
  const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error("PII scan must run inside a Git repository");
  }
  return result.stdout.trim();
}

function currentTreeFindings(repoRoot: string): Finding[] {
  const trackedPaths = runGit(repoRoot, ["ls-files", "-z"])
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .sort();

  const findings: Finding[] = [];
  for (const path of trackedPaths) {
    const absolutePath = resolve(repoRoot, path);
    try {
      if (statSync(absolutePath).isFile()) {
        findings.push(
          ...scanBuffer(readFileSync(absolutePath), "WORKTREE", path),
        );
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") {
        throw error;
      }
    }
  }

  return findings;
}

function commitTreeEntries(repoRoot: string, revision: string): GitTreeEntry[] {
  return runGit(repoRoot, ["ls-tree", "-r", "-z", "--full-tree", revision])
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .flatMap((entry) => {
      const separator = entry.indexOf("\t");
      if (separator === -1) {
        return [];
      }

      const [mode, type, oid] = entry.slice(0, separator).split(" ");
      if (!mode || type !== "blob" || !oid) {
        return [];
      }

      return [{ oid, path: entry.slice(separator + 1) }];
    });
}

function historyFindings(repoRoot: string): Finding[] {
  const revisions = runGit(repoRoot, ["rev-list", "--all"])
    .toString("utf8")
    .trim()
    .split("\n")
    .filter(Boolean);
  const findings: Finding[] = [];
  const blobFindingCache = new Map<string, TextFinding[]>();

  for (const revision of revisions) {
    findings.push(
      ...scanBuffer(
        runGit(repoRoot, ["cat-file", "commit", revision]),
        revision,
        "<commit-metadata>",
      ),
    );

    for (const entry of commitTreeEntries(repoRoot, revision)) {
      let blobFindings = blobFindingCache.get(entry.oid);
      if (!blobFindings) {
        const text = decodeText(
          runGit(repoRoot, ["cat-file", "blob", entry.oid]),
        );
        blobFindings = text === null ? [] : scanText(text);
        blobFindingCache.set(entry.oid, blobFindings);
      }

      findings.push(
        ...blobFindings.map((finding) => ({
          ...finding,
          revision,
          file: entry.path,
        })),
      );
    }
  }

  const refs = runGit(repoRoot, [
    "for-each-ref",
    "--format=%(objectname)%09%(objecttype)%09%(refname)",
  ])
    .toString("utf8")
    .trim()
    .split("\n")
    .filter(Boolean);
  const scannedTagObjects = new Set<string>();

  for (const ref of refs) {
    const [oid, objectType, refName] = ref.split("\t", 3);
    if (!oid || !objectType || !refName) {
      continue;
    }

    findings.push(
      ...scanText(refName).map((finding) => ({
        ...finding,
        revision: oid,
        file: "<ref-name>",
      })),
    );

    if (objectType === "tag" && !scannedTagObjects.has(oid)) {
      findings.push(
        ...scanBuffer(
          runGit(repoRoot, ["cat-file", "tag", oid]),
          oid,
          "<tag-metadata>",
        ),
      );
      scannedTagObjects.add(oid);
    }
  }

  return findings;
}

function usage(): string {
  return [
    "Usage: bun scripts/check-repository-pii.ts [--all-history]",
    "",
    "Without flags, scans the current tracked working tree.",
    "With --all-history, also scans every commit and ref reachable by Git.",
  ].join("\n");
}

export function main(args: string[]): number {
  if (args.includes("--help")) {
    console.log(usage());
    return 0;
  }

  const unknownArgument = args.find((argument) => argument !== "--all-history");
  if (unknownArgument) {
    console.error(usage());
    return 2;
  }

  try {
    const repoRoot = repositoryRoot();
    const findings = currentTreeFindings(repoRoot);
    if (args.includes("--all-history")) {
      findings.push(...historyFindings(repoRoot));
    }

    for (const finding of findings) {
      console.error(formatFinding(finding));
    }

    if (findings.length > 0) {
      console.error(`PII scan failed: ${findings.length} location(s) found.`);
      return 1;
    }

    console.log("PII scan passed: no disallowed locations found.");
    return 0;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown scan error";
    console.error(`PII scan error: ${message}`);
    return 2;
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
) {
  process.exitCode = main(process.argv.slice(2));
}
