// Builds the app as plain files (in out/) for GitHub Pages (the site root). Run: npm run export
//
// GitHub Pages hides every folder whose name starts with "_" (a Jekyll rule), and Next.js puts all its
// scripts in "_next/". So after building, the folder is renamed to "next-static/" and every reference
// to it inside the built files is updated to match.
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

execSync("next build", { stdio: "inherit", env: { ...process.env, STATIC_EXPORT: "1" } });

const OUT = "out";
if (existsSync(join(OUT, "_next"))) renameSync(join(OUT, "_next"), join(OUT, "next-static"));

const TEXT = /\.(html|js|css|txt|json|map)$/;
let changed = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (TEXT.test(name)) {
      const s = readFileSync(p, "utf8");
      const t = s.split("/_next/").join("/next-static/");
      if (t !== s) {
        writeFileSync(p, t);
        changed++;
      }
    }
  }
}
walk(OUT);
console.log(`Renamed _next/ to next-static/ and updated ${changed} files.`);
