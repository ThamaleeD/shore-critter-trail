// Builds the app as plain files (in out/) for GitHub Pages. Run: npm run export
import { execSync } from "node:child_process";
execSync("next build --webpack", { stdio: "inherit", env: { ...process.env, STATIC_EXPORT: "1" } });
