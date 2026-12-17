import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(out + "/vendor", { recursive: true });
mkdirSync(out + "/fonts", { recursive: true });
for (const p of ["index.html", "css", "js", "images"]) if (existsSync(p)) cpSync(p, out + "/" + p, { recursive: true });
const nm = "node_modules/";
const copy = {
  "vendor/anime.umd.min.js": "animejs/dist/bundles/anime.umd.min.js",
  "vendor/three.min.js": "three/build/three.min.js",
  "fonts/bricolage-grotesque-wght.woff2": "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2",
  "fonts/ibm-plex-mono-400.woff2": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
  "fonts/ibm-plex-mono-500.woff2": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
};
for (const [to, from] of Object.entries(copy)) cpSync(nm + from, out + "/" + to);
console.log("built", Object.keys(copy).length, "npm files into dist/");
