import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.js";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = resolve(root, ".env");
if (existsSync(envPath)) process.loadEnvFile(envPath);
if (!process.env.ADMIN_PASSWORD) {
  if (existsSync(envPath))
    throw new Error("请在 .env 中配置至少 12 位 ADMIN_PASSWORD");
  writeFileSync(
    envPath,
    `ADMIN_PASSWORD=${randomBytes(18).toString("base64url")}\nPORT=3100\nHOST=127.0.0.1\nCOOKIE_SECURE=false\n`,
    { mode: 0o600 },
  );
  process.loadEnvFile(envPath);
  console.log("已生成后台密码，保存在项目 .env 文件中。");
}
const dataPath =
  process.env.DATABASE_PATH || resolve(root, "data/studio.sqlite");
mkdirSync(dirname(dataPath), { recursive: true });
const { app, published } = createApp({
  databasePath: dataPath,
  password: process.env.ADMIN_PASSWORD,
  secureCookie: process.env.COOKIE_SECURE === "true",
});
const escapeHtml = (value) =>
  String(value).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
// Ship published content inside the HTML so the first paint needs no API round trip.
const renderIndex = (html) => {
  const content = published(),
    title = escapeHtml(`${content.profile.name} — ${content.profile.role}`),
    description = escapeHtml(content.profile.intro.slice(0, 160));
  const json = JSON.stringify(content).replace(/</g, "\\u003c");
  return html
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(
      "</head>",
      `<meta property="og:type" content="website"/><meta property="og:title" content="${title}"/><meta property="og:description" content="${description}"/><script id="initial-content" type="application/json">${json}</script></head>`,
    );
};
if (process.argv.includes("--production")) {
  if (!existsSync(resolve(root, "dist/index.html")))
    throw new Error("请先执行 npm run build");
  const html = readFileSync(resolve(root, "dist/index.html"), "utf8");
  app.use(express.static(resolve(root, "dist"), { index: false }));
  app.get("/{*path}", (req, res) => res.type("html").send(renderIndex(html)));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root,
    server: { middlewareMode: true },
    appType: "custom",
  });
  app.use(vite.middlewares);
  app.get("/{*path}", async (req, res, next) => {
    try {
      const html = await vite.transformIndexHtml(
        req.originalUrl,
        readFileSync(resolve(root, "index.html"), "utf8"),
      );
      res.type("html").send(renderIndex(html));
    } catch (error) {
      next(error);
    }
  });
}
const port = Number(process.env.PORT || 3100),
  host = process.env.HOST || "127.0.0.1";
app.listen(port, host, () =>
  console.log(
    `Neo Studio: http://${host}:${port}\n后台: http://${host}:${port}/admin`,
  ),
);
