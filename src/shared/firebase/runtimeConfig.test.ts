import { describe, expect, it } from "vitest";
import { parseFirebaseConfig } from "./runtimeConfig";

const validConfig = {
  apiKey: "test-key",
  authDomain: "example.firebaseapp.com",
  projectId: "example",
  appId: "1:123:web:abc",
};

describe("Firebase runtime config", () => {
  it("accepts a Firebase web app config", () => {
    expect(parseFirebaseConfig(validConfig)).toEqual(validConfig);
  });

  it("rejects missing fields before Firebase starts", () => {
    expect(() => parseFirebaseConfig({ ...validConfig, projectId: "" })).toThrow(
      "projectId",
    );
  });

  it("rejects non-JSON-object values", () => {
    expect(() => parseFirebaseConfig(null)).toThrow("JSON object");
  });
});
