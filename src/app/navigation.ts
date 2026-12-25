export type View = "home" | "accounts" | "transactions" | "transaction-add" | "analytics" | "scheduled" | "settings";
export type Navigation = { view: View; history: View[] };
export type NavigationAction = { type: "open"; view: View } | { type: "back" };

export const initialNavigation: Navigation = { view: "home", history: [] };

export function navigationReducer(state: Navigation, action: NavigationAction): Navigation {
  if (action.type === "back") {
    return { view: state.history.at(-1) ?? "home", history: state.history.slice(0, -1) };
  }
  if (action.view === state.view) return state;
  return { view: action.view, history: [...state.history, state.view] };
}
