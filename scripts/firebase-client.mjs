import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

export function firebaseClient(project) {
  const require = createRequire(import.meta.url);
  const root = execFileSync(process.platform==="win32" ? "cmd.exe" : "npm",
    process.platform==="win32" ? ["/d","/c","npm.cmd root -g"] : ["root","-g"],{encoding:"utf8"}).trim();
  const lib = join(root,"firebase-tools","lib");
  const auth = require(join(lib,"auth.js"));
  const { Client } = require(join(lib,"apiv2.js"));
  const account = auth.getProjectDefaultAccount(process.cwd());
  if (!account) throw Error("Run firebase login first.");
  auth.setActiveAccount({project},account);
  const database = "projects/"+project+"/databases/(default)/documents";
  const firestore = new Client({urlPrefix:"https://firestore.googleapis.com"});
  const identity = new Client({urlPrefix:"https://identitytoolkit.googleapis.com"});
  return {
    database,
    deploymentEmail:account.user.email?.trim().toLowerCase(),
    async permissions() {
      return (await identity.get("/admin/v2/projects/"+project+"/config")).body.client?.permissions ?? {};
    },
    async protectAccounts() {
      await identity.patch("/admin/v2/projects/"+project+"/config?updateMask=client.permissions.disabledUserDeletion",
        {client:{permissions:{disabledUserDeletion:true}}});
    },
    async webConfig() {
      const api = new Client({urlPrefix:"https://firebase.googleapis.com"});
      const path="/v1beta1/projects/"+project+"/webApps";
      const apps=(await api.get(path)).body.apps ?? [];
      if (apps.length!==1) throw Error("Register one Web app or manually copy its web config before setup.");
      return (await api.get(path+"/"+apps[0].appId+"/config")).body;
    },
    async lookup(email) {
      const result = await identity.post("/v1/projects/"+project+"/accounts:lookup",{email:[email]});
      return result.body.users?.[0];
    },
    async read(path) {
      const response = await firestore.get("/v1/"+database+"/"+path,{resolveOnHTTPError:true});
      if (response.status===404) return null;
      if (response.status!==200) throw Error("Firestore read failed ("+response.status+"). Check project permissions.");
      return response.body;
    },
    async commit(writes) {
      await firestore.post("/v1/"+database+":commit",{writes});
    }
  };
}
