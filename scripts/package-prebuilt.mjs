import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import { join, resolve, sep } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const dist = join(projectRoot, "dist");
const output = join(projectRoot, "prebuilt", "meowntracker");
if (!output.startsWith(projectRoot + sep)) {
  throw new Error("Prebuilt output must remain inside the project.");
}

const files = await readdir(dist);
if (!files.includes("index.html")) {
  throw new Error("Build output is missing. Run npm run check first.");
}
if (files.includes("firebase-config.json")) {
  throw new Error("Remove public/firebase-config.json before packaging. A reusable prebuilt package must not include one user's Firebase config.");
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(dist, join(output, "dist"), { recursive: true, force: true });
for (const name of ["firebase.json", "firestore.rules", "firestore.indexes.json", "firebase-config.example.json", "PREBUILT-README.md", "LICENSE"]) {
  const source = join(projectRoot, name);
  if (!(await stat(source)).isFile()) throw new Error(`Missing ${name}`);
  await cp(source, join(output, name), { force: true });
}
console.log(`Reusable prebuilt files are in ${output}`);
