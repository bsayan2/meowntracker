import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";

const types = {
  ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript",
  ".webmanifest":"application/manifest+json", ".svg":"image/svg+xml",
  ".png":"image/png", ".jpg":"image/jpeg", ".woff2":"font/woff2"
};

// Shared by the loopback preview and distributor. Keep local exports, config
// files, source maps and unrelated files out of the reusable web root.
export function webFiles(root) {
  const files = [];
  for (const entry of readdirSync(root,{withFileTypes:true})) {
    if (entry.isFile() && /^(index\.html|manifest\.webmanifest|[\w-]+\.(svg|png))$/.test(entry.name))
      files.push(entry.name);
    if (entry.isDirectory() && entry.name==="assets") {
      for (const asset of readdirSync(join(root,"assets"),{withFileTypes:true})) {
        if (asset.isFile() && /^[\w.-]+$/.test(asset.name) && Object.hasOwn(types,extname(asset.name)))
          files.push("assets/"+asset.name);
      }
    }
  }
  if (!files.includes("index.html") || !files.some(file=>file.endsWith(".js")))
    throw Error("Missing production build. Run npm run build or extract the complete prebuilt package.");
  return files;
}

export function validateWebConfig(config,project) {
  for (const key of ["projectId","authDomain","apiKey","appId"]) {
    if (typeof config?.[key]!=="string" || !config[key].trim()) throw Error("Missing Firebase Web app field "+key+".");
  }
  if (config.projectId!==project) throw Error("The web config belongs to a different Firebase project.");
  if (Object.keys(config).some(key=>/private[_-]?key|client_email|secret|password|token/i.test(key)) || JSON.stringify(config).includes("BEGIN PRIVATE KEY"))
    throw Error("Remove private credentials. Use only the public Firebase Web app configuration.");
  return config;
}

export function readConfig(file,project) {
  const data=JSON.parse(readFileSync(file,"utf8").replace(/^\uFEFF/,""));
  return validateWebConfig(data,project ?? data.projectId);
}

export async function preview(root="dist",port=4173) {
  const files=new Set(webFiles(root));
  const config=readConfig(join(root,"firebase-config.json"));
  const server=createServer((req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    const url = req.url.split("?")[0];
    const name = url==="/" ? "index.html" : url.slice(1);
    if (!["HEAD","GET"].includes(req.method) || !/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host??"")) {
      res.writeHead(403).end(); return;
    }
    if (name==="firebase-config.json") {
      res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify(config)); return;
    }
    if (!files.has(name)) { res.writeHead(404).end(); return; }
    try {
      const data=readFileSync(join(root,name));
      res.writeHead(200,{"Content-Type":types[extname(name)]}).end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(port,"127.0.0.1",resolve));
  return server;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const server=await preview();
  console.log("Open http://localhost:"+server.address().port+" using your Firebase CLI Google account. Stop with Ctrl+C.");
}
