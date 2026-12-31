import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { preview, validateWebConfig, webFiles } from "./preview.mjs";

const config={projectId:"demo-install",apiKey:"example",appId:"demo-app",authDomain:"demo-install.firebaseapp.com"};
assert.throws(()=>validateWebConfig(config,"another-project"),/different/);
assert.throws(()=>validateWebConfig({...config,appId:""},"demo-install"),/appId/);
assert.throws(()=>validateWebConfig({...config,private_key:"example"},"demo-install"),/private credentials/);
const root=await mkdtemp(join(tmpdir(),"meown-preview-"));
let server;
try {
  await mkdir(join(root,"assets"));
  for (const [path,body] of Object.entries({
    "index.html":"<h1>Preview</h1>", "assets/index-build.js":"export default 1",
    "firebase-config.json":JSON.stringify(config),".env":"local","assets/credentials.json":"private"
  })) await writeFile(join(root,path),body);
  assert.deepEqual(webFiles(root).sort(),["assets/index-build.js","index.html"]);
  server=await preview(root,0);
  const {address,port}=server.address();
  assert.equal(address,"127.0.0.1");
  const url="http://"+address+":"+port;
  assert.equal(await (await fetch(url)).text(),"<h1>Preview</h1>");
  assert.deepEqual(await (await fetch(url+"/firebase-config.json")).json(),config);
  assert.equal((await fetch(url+"/assets/index-build.js?v=1")).status,200);
  assert.equal((await fetch(url+"/.env")).status,404);
  assert.equal((await fetch(url+"/assets/credentials.json")).status,404);
  assert.equal((await fetch(url+"/missing.js")).status,404);
  console.log("PASS local sign-in preview, web config validation and package file boundaries");
} finally {
  server?.close();
  await rm(root,{recursive:true,force:true});
}
