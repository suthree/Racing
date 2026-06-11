import { copyFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const outputDir = "dist";
const staticFiles = [
  "index.html",
  "game.js",
  "styles.css",
  "image.png",
  "image-1.png",
  "image-2.png",
];

await rm(outputDir, { force: true, recursive: true });
await mkdir(outputDir, { recursive: true });

await Promise.all(
  staticFiles.map((file) => copyFile(file, join(outputDir, file))),
);

console.log(`Built ${staticFiles.length} files into ${outputDir}/`);
