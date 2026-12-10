// Scans the repo for secrets with gitleaks: the git history, then the working
// tree; with `--staged`, only the changes staged for commit (the pre-commit
// hook). Downloads a pinned, checksum-verified gitleaks on first use.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "8.30.1";
const CHECKSUMS = {
  darwin_arm64: "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
  darwin_x64: "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
  linux_arm64: "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
  linux_x64: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
  windows_arm64: "b95f5e4f5c425cedca7ee203d9afd29597e692c4924a12ed42f970537c72cc0f",
  windows_x64: "d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e",
};

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const platform = isWindows ? "windows" : process.platform;
const target = `${platform}_${process.arch}`;
const cacheDir = path.join(root, "node_modules", ".cache", "gitleaks", VERSION);
const binary = path.join(cacheDir, isWindows ? "gitleaks.exe" : "gitleaks");

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function download() {
  const expected = CHECKSUMS[target];
  if (!expected) fail(`gitleaks: no release for ${target}; install gitleaks ${VERSION} yourself.`);
  const archiveName = `gitleaks_${VERSION}_${target}.${isWindows ? "zip" : "tar.gz"}`;
  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${archiveName}`;
  console.log(`Downloading gitleaks ${VERSION}...`);
  const response = await fetch(url);
  if (!response.ok) fail(`gitleaks: download failed (${response.status}) from ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== expected) fail(`gitleaks: checksum mismatch for ${archiveName}`);

  mkdirSync(cacheDir, { recursive: true });
  const archive = path.join(cacheDir, archiveName);
  writeFileSync(archive, bytes);
  // Windows' own tar (bsdtar) reads zip files; Git Bash's GNU tar doesn't.
  const tar = isWindows
    ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe")
    : "tar";
  const result = spawnSync(tar, ["-xf", archive, "-C", cacheDir], { stdio: "inherit" });
  if (result.status !== 0 || !existsSync(binary)) fail("gitleaks: could not unpack the download");
}

function scan(args) {
  const config = path.join(root, ".gitleaks.toml");
  const result = spawnSync(binary, [...args, "--config", config, "--redact", "--no-banner"], {
    cwd: root,
    stdio: "inherit",
  });
  return result.status === 0;
}

function scanRepo() {
  const historyClean = scan(["git", "."]);
  const treeClean = scan(["dir", "."]);
  return historyClean && treeClean;
}

if (!existsSync(binary)) await download();
const clean = process.argv.includes("--staged") ? scan(["git", "--staged", "."]) : scanRepo();
if (!clean) fail("gitleaks found possible secrets (see above).");
