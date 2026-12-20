const requiredFields = ["apiKey", "authDomain", "projectId", "appId"] as const;

type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
};

export function parseFirebaseConfig(value: unknown): FirebaseWebConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("firebase-config.json must contain a JSON object.");
  }

  const config = value as Record<string, unknown>;
  const missing = requiredFields.filter(
    (field) => typeof config[field] !== "string" || !config[field].trim(),
  );
  if (missing.length > 0) {
    throw new Error(`firebase-config.json is missing: ${missing.join(", ")}.`);
  }

  for (const field of ["storageBucket", "messagingSenderId", "measurementId"]) {
    if (config[field] !== undefined && typeof config[field] !== "string") {
      throw new Error(`firebase-config.json field ${field} must be a string.`);
    }
  }

  return config as FirebaseWebConfig;
}

export async function loadFirebaseConfig(): Promise<FirebaseWebConfig> {
  const configUrl = `${import.meta.env.BASE_URL}firebase-config.json`;
  let response: Response;
  try {
    response = await fetch(configUrl, { cache: "no-store" });
  } catch {
    throw new Error(`Could not load ${configUrl}. Check that the config file is deployed.`);
  }

  if (!response.ok) {
    throw new Error(`Could not load ${configUrl} (HTTP ${response.status}). Copy firebase-config.example.json to firebase-config.json and fill in your Firebase web app values.`);
  }

  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new Error(`${configUrl} is not valid JSON.`);
  }
  return parseFirebaseConfig(value);
}
