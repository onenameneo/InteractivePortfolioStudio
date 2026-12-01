// Lists CSS rules whose every selector names a class never referenced in src/*.tsx; --apply deletes them.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import postcss from "/Users/neo/NeoLand/code/localCode/Neo-stie/personal-intro/node_modules/.pnpm/postcss@8.5.28/node_modules/postcss/lib/postcss.js";
const dir = "src/";
const tsx = readdirSync(dir).filter(f => /\.tsx?$/.test(f)).map(f => readFileSync(dir + f, "utf8")).join("\n");
const words = new Set(tsx.match(/[A-Za-z][\w-]*/g));
const dead = (sel) => !/:(is|where|not|has)\(/.test(sel) && (sel.match(/\.([A-Za-z][\w-]*)/g) || []).some(c => !c.startsWith(".lucide") && !words.has(c.slice(1)));
let total = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith(".css"))) {
  const root = postcss.parse(readFileSync(dir + f, "utf8"));
  root.walkRules(rule => {
    if (rule.parent.type === "atrule" && /keyframes/.test(rule.parent.name)) return;
    const sels = rule.selectors, keep = sels.filter(s => !dead(s));
    if (keep.length === sels.length) return;
    total++;
    console.log(`${f}:${rule.source.start.line} ${keep.length ? "trim" : "drop"} ${sels.filter(dead).join(", ").slice(0, 120)}`);
    if (!keep.length) rule.remove(); else rule.selectors = keep;
  });
  root.walkAtRules(a => { if (a.nodes && !a.nodes.length) a.remove(); });
  if (process.argv.includes("--apply")) writeFileSync(dir + f, root.toString());
}
console.log("rules affected:", total);
