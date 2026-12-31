import { webFiles } from "./preview.mjs";
import { cp, mkdir, rm, stat, access } from "node:fs/promises";
import { join, resolve, sep } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const dist = join(projectRoot, "dist");
const output = join(projectRoot, "prebuilt", "meowntracker");
if (!output.startsWith(projectRoot + sep)) {
  throw new Error("Prebuilt output must remain inside the project.");
}

const files = [...webFiles(dist), "THIRD_PARTY_LICENSES.md"];
try {
  await access(join(output,"dist","firebase-config.json"));
  throw Error("Existing prebuilt folder contains an installation config. Keep that installation separate before packaging.");
} catch (error) {
  if (error.code!=="ENOENT") throw error;
}
await rm(output, {recursive:true,force:true});
await mkdir(output,{recursive:true});
for (const file of files) await cp(join(dist,file),join(output,"dist",file));
for (const name of ["firebase.json", "firestore.rules", "firestore.indexes.json", "firebase-config.example.json", "PREBUILT-README.md", "LICENSE", "AGENTS.md", "README.md", "docs/source-architecture.md", "docs/setup-and-deploy.md", "scripts/setup.mjs", "scripts/firebase-client.mjs", "scripts/preview.mjs", "docs/self-hosting.md", "Caddyfile.example"]) {
  const source = join(projectRoot, name);
  if (!(await stat(source)).isFile()) throw new Error(`Missing ${name}`);
  await cp(source, join(output, name), { force: true });
}
console.log(`Reusable prebuilt files are in ${output}`);
