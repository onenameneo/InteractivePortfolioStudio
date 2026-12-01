#!/usr/bin/env node
// 把本地 data/（SQLite + 上传图片）单向同步到自有服务器。
// 本地是唯一数据源；服务器后台里的修改会被覆盖。
// 用法: 在 .env 或环境变量设置 SYNC_HOST / SYNC_DIR，然后 npm run sync:data
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env");
if (existsSync(envPath)) process.loadEnvFile(envPath);

const host = process.env.SYNC_HOST;
const remoteDir = process.env.SYNC_DIR;
const service = process.env.SERVICE_NAME || "neo-studio";
const pm2App = process.env.PM2_APP_NAME || service;

if (!host || !remoteDir) {
  console.error("请先设置服务器地址，例如写入本地 .env：");
  console.error("  SYNC_HOST=neo@example.com");
  console.error("  SYNC_DIR=/srv/personal-intro");
  process.exit(1);
}

const dbPath = process.env.DATABASE_PATH || join(root, "data/studio.sqlite");
const uploads = join(root, "data/uploads");
if (!existsSync(dbPath)) {
  console.error(`找不到数据库：${dbPath}`);
  process.exit(1);
}

const tmp = mkdtempSync(join(tmpdir(), "neo-sync-"));
const snapshot = join(tmp, ".incoming.sqlite");

try {
  // WAL 模式下直接复制会漏掉未落盘的数据，用 VACUUM INTO 取一致快照。
  const db = new DatabaseSync(dbPath);
  db.exec(`VACUUM INTO '${snapshot.replaceAll("'", "''")}'`);
  db.close();

  run("rsync", ["-az", snapshot, `${host}:${remoteDir}/data/`]);
  if (existsSync(uploads)) {
    console.log("   （--delete：服务器上本地没有的图片会被删除）");
    run("rsync", ["-az", "--delete", `${uploads}/`, `${host}:${remoteDir}/data/uploads/`]);
  }
  run("ssh", [host, "bash", "-s", "--", remoteDir, service, pm2App], REMOTE);
  console.log(`完成：本地内容已同步到 ${host}:${remoteDir}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

function run(command, args, input) {
  console.log(`→ ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    stdio: [input ? "pipe" : "inherit", "inherit", "inherit"],
    input,
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status || 1);
}

const REMOTE = String.raw`
set -Eeuo pipefail
cd "$1"
[[ -f data/.incoming.sqlite ]] || { echo "没有收到数据库快照"; exit 1; }
cp -f data/studio.sqlite data/studio.before-sync.sqlite 2>/dev/null || true

# 运行中的进程持有 SQLite 文件句柄，必须停服后再替换。
if command -v pm2 >/dev/null && pm2 describe "$3" >/dev/null 2>&1; then
  pm2 stop "$3" >/dev/null
  mv -f data/.incoming.sqlite data/studio.sqlite
  rm -f data/studio.sqlite-wal data/studio.sqlite-shm
  pm2 restart "$3" --update-env >/dev/null
elif command -v systemctl >/dev/null && systemctl cat "$2" >/dev/null 2>&1; then
  sudo systemctl stop "$2"
  mv -f data/.incoming.sqlite data/studio.sqlite
  rm -f data/studio.sqlite-wal data/studio.sqlite-shm
  sudo systemctl start "$2"
else
  echo "未检测到 pm2/systemd 服务，请手动重启："
  echo "  mv data/.incoming.sqlite data/studio.sqlite && rm -f data/studio.sqlite-wal data/studio.sqlite-shm"
  exit 1
fi
`;
