import { describe, expect, it } from "vitest";
import { initialNavigation, navigationReducer, type View } from "./navigation";

describe("caller navigation", () => {
  it("treats main tabs as peers and reserves history for contextual screens", () => {
    let state = navigationReducer(initialNavigation, { type: "tab", view: "accounts" });
    state = navigationReducer(state, { type: "tab", view: "analytics" });
    state = navigationReducer(state, { type: "tab", view: "transactions" });
    expect(state).toEqual({ view: "transactions", history: [] });
    const settings = navigationReducer(state, { type: "open", view: "settings" });
    expect(navigationReducer(settings, { type: "back" })).toEqual(state);
    expect(navigationReducer(settings, { type: "tab", view: "scheduled" })).toEqual({ view: "scheduled", history: [] });
    expect(navigationReducer(state, { type: "tab", view: "transactions" })).toBe(state);
  });
  it("returns from Settings to a transaction draft and then to its originating tab", () => {
    const root = navigationReducer(initialNavigation, { type: "tab", view: "transactions" });
    const draft = navigationReducer(root, { type: "open", view: "transaction-add" });
    const settings = navigationReducer(draft, { type: "open", view: "settings" });
    expect(navigationReducer(settings, { type: "back" })).toEqual(draft);
    expect(navigationReducer(draft, { type: "back" })).toEqual(root);
  });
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
