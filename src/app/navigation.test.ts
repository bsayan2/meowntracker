import { describe, expect, it } from "vitest";
import { initialNavigation, navigationReducer, type View } from "./navigation";

describe("caller navigation", () => {
  it.each<View>(["home", "accounts", "transactions", "analytics", "scheduled", "settings"])("returns transaction close/save to its caller: %s", caller => {
    const origin = navigationReducer(initialNavigation, { type: "open", view: caller });
    const form = navigationReducer(origin, { type: "open", view: "transaction-add" });
    expect(navigationReducer(form, { type: "back" })).toEqual(origin);
  });
  it("returns Settings to Accounts and supports nested returns", () => {
    let state = navigationReducer(initialNavigation, { type: "open", view: "accounts" });
    state = navigationReducer(state, { type: "open", view: "settings" });
    state = navigationReducer(state, { type: "open", view: "transaction-add" });
    state = navigationReducer(state, { type: "back" });
    expect(state.view).toBe("settings");
    state = navigationReducer(state, { type: "back" });
    expect(state.view).toBe("accounts");
    expect(navigationReducer(state, { type: "back" })).toEqual(initialNavigation);
  });
  it("does not add duplicate destinations or retain closed forms", () => {
    const accounts = navigationReducer(initialNavigation, { type: "open", view: "accounts" });
    expect(navigationReducer(accounts, { type: "open", view: "accounts" })).toBe(accounts);
    const form = navigationReducer(accounts, { type: "open", view: "transaction-add" });
    const closed = navigationReducer(form, { type: "back" });
    expect(navigationReducer(closed, { type: "open", view: "transaction-add" })).toEqual(form);
    expect(navigationReducer(initialNavigation, { type: "back" })).toEqual(initialNavigation);
  });
});
