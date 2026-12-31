import { preview, readConfig, validateWebConfig } from "./preview.mjs";
import { createInterface } from "node:readline/promises";
import { existsSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { firebaseClient } from "./firebase-client.mjs";

const value = v => typeof v==="boolean" ? {booleanValue:v} : {stringValue:v};
const fields = obj => Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,value(v)]));
const string = (doc,key) => doc?.fields?.[key]?.stringValue;

export async function planAccess(client, email, action, mode="private") {
  if (!["setup","recover","verify"].includes(action) || !["private","personal","public"].includes(mode))
    throw Error("Invalid command or installation mode.");
  email = (email || client.deploymentEmail || "").trim().toLowerCase();
  if (!email || email.includes("/")) throw Error("Sign in to Firebase CLI with your Google account.");
  const user = await client.lookup(email);
  if (!user) throw Object.assign(Error("Sign in once with the Firebase CLI Google account, then rerun setup. See docs/setup-and-deploy.md."),{code:"FIRST_LOGIN"});
  if (!user.emailVerified || user.disabled || user.email?.toLowerCase()!==email ||
      !user.providerUserInfo?.some(p=>p.providerId==="google.com" && p.email?.toLowerCase()===email))
    throw Error("No matching enabled, verified Google identity. Sign in once with Google on this project, then retry.");
  const uid=user.localId;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) throw Error("Unexpected UID. Check Firebase Authentication.");
  const [config,owner,access] = await Promise.all(["system/configuration","system/owner","access/"+uid].map(path=>client.read(path)));
  if (owner && string(owner,"uid")!==uid) throw Error("Owner UID differs. Use the original Google account. No data was changed.");
  const writes=[];
  function put(path,data,previous) {
    writes.push({update:{name:client.database+"/"+path,fields:fields(data)},
      currentDocument:previous?{updateTime:previous.updateTime}:{exists:false}});
  }
  if (action==="setup" && !config && !owner) {
    if (email!==client.deploymentEmail) throw Error("Initialize with the active Firebase CLI account. Use firebase login:use to switch accounts.");
    if (access && string(access,"role")!=="super") throw Error("Existing access record found. Verify the project before initialization.");
    put("system/configuration",{accessMode:mode,allowAccessRequests:true,allowInvitations:true,defaultRole:"write",setupCompleted:true});
    put("system/owner",{uid});
    if (!access) put("access/"+uid,{email,role:"super"});
  } else {
    if (!owner || !config || !config.fields?.setupCompleted?.booleanValue || !["private","personal","public"].includes(string(config,"accessMode")))
      throw Error("Installation missing or incomplete. Check the project and restore its configuration before recovery.");
    if (string(access,"role")!=="super" || string(access,"email")!==email) {
      if (action!=="recover") throw Error("Owner role needs repair. Run admin:recover with the original identity.");
      put("access/"+uid,{email,role:"super"},access);
    }
  }
  return {writes,mode:string(config,"accessMode")??mode};
}

function run(command,args) {
  if (process.platform==="win32") execFileSync("cmd.exe",["/d","/c",command+".cmd",...args],{stdio:"inherit"});
  else execFileSync(command,args,{stdio:"inherit"});
}

async function main() {
  const {values,positionals:[action="setup"]}=parseArgs({allowPositionals:true,options:{
    help:{type:"boolean"},prepare:{type:"boolean"},project:{type:"string"},email:{type:"string"},mode:{type:"string"},apply:{type:"boolean"},
    "protect-accounts":{type:"boolean"},deploy:{type:"boolean"},"dry-run":{type:"boolean"}
  }});
  if (values.help) {
    console.log([
      "Usage: node scripts/setup.mjs setup|verify|recover --project PROJECT_ID",
      "setup defaults to private. Use --prepare for config only, --mode private|public|personal,",
      "--protect-accounts to disable account self-deletion project-wide, --deploy for Firebase Hosting,",
      "or --apply to confirm writes. Use --dry-run to preview without writes.",
      "For an existing installation, --email identifies the original owner."
    ].join("\n"));
    return;
  }
  if (action!=="setup" && (values.prepare || values.deploy || values.mode || values["protect-accounts"]))
    throw Error("Installation options require the setup command.");
  if (values.prepare && (values.deploy || values.apply || values["protect-accounts"])) throw Error("--prepare only configures local files.");
  const rl=createInterface({input:process.stdin,output:process.stdout});
  const ask = async (prompt,fallback="") => {
    if (!process.stdin.isTTY) return fallback;
    return (await rl.question(prompt)).trim() || fallback;
  };
  try {
    const source=existsSync("src/main.tsx");
    const path=source?"public/firebase-config.json":"dist/firebase-config.json";
    const config=existsSync(path)?readConfig(path):null;
    const project=values.project || await ask("Firebase project ID: ");
    if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) || (config && config.projectId!==project))
      throw Error("Provide an explicit project ID matching the local web config.");
    if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) throw Error("Unset emulator variables before using project commands.");
    const client=firebaseClient(project);
    if (!config) {
      if (action!=="setup") throw Error("Missing "+path);
      const web=validateWebConfig(await client.webConfig(),project);
      if (!values["dry-run"]) writeFileSync(path,JSON.stringify(web,null,2)+"\n",{flag:"wx"});
      console.log("Selected registered Web app",web.appId);
    }
    if (values.prepare) {
      console.log(project,values["dry-run"]?"configuration preview":"configuration ready at "+path);
      return;
    }
    const email=values.email || client.deploymentEmail;
    const mode=values.mode ?? (action==="setup" && !values.apply ? await ask("Access mode [private] / personal / public: ","private") : "private");
    let plan;
    try { plan=await planAccess(client,email,action,mode); }
    catch (error) {
      if (error.code!=="FIRST_LOGIN" || action!=="setup" || values["dry-run"] || values.apply || !process.stdin.isTTY) throw error;
      console.log("First sign-in required. Enable Google sign-in and add localhost in Authentication → Settings → Authorized domains.");
      if (await ask("Start a local sign-in preview? [Y/n] ")==="n") throw error;
      if (source) run("npm",["run","build"]);
      readConfig("dist/firebase-config.json",project);
      const server=await preview("dist",0);
      try {
        console.log("Open http://localhost:"+server.address().port+" and sign in with the same Google account as firebase login.");
        await ask("When Setup required appears, press Enter to verify the owner. ");
      } finally { server.close(); }
      plan=await planAccess(client,email,action,mode);
    }
    console.log(project,"· verified Google owner ·",plan.mode,"·",plan.writes.length,"administrative writes");
    if (values["dry-run"]) return;
    if (plan.writes.length) {
      if (!values.apply && await ask("Type the project ID to apply: ")!==project) throw Error("Cancelled.");
      await client.commit(plan.writes);
      await planAccess(client,email,"verify");
    }
    if (action==="setup" && (values["protect-accounts"] || (!values.apply && await ask("Disable Firebase account self-deletion for ALL users? [y/N] ")==="y"))) {
      if (!(await client.permissions()).disabledUserDeletion) await client.protectAccounts();
      if (!(await client.permissions()).disabledUserDeletion) throw Error("Could not verify Firebase self-deletion protection.");
      console.log("Firebase account self-deletion disabled.");
    }
    console.log("Super Admin verified. Ledger data was not modified.");
    if (action==="setup" && (values.deploy || (!values.apply && await ask("Build and deploy rules, indexes and Hosting? [y/N] ")==="y"))) {
      if (source) run("npm",["run","check"]);
      readConfig("dist/firebase-config.json",project);
      run("firebase",["deploy","--only","firestore:rules,firestore:indexes","--project",project]);
      run("firebase",["deploy","--only","hosting","--project",project]);
    }
  } finally { rl.close(); }
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(error=>{console.error(error.message);process.exitCode=1});
