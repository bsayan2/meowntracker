export type View = "home" | "accounts" | "transactions" | "transaction-add" | "analytics" | "scheduled" | "settings";
export type MainView = Exclude<View, "transaction-add" | "settings">;
export type Navigation = { view: View; history: View[] };
export type NavigationAction = { type: "open"; view: View } | { type: "tab"; view: MainView } | { type: "back" };

export const initialNavigation: Navigation = { view: "home", history: [] };

export function navigationReducer(state: Navigation, action: NavigationAction): Navigation {
  if (action.type === "tab") return state.view === action.view && !state.history.length ? state : { view: action.view, history: [] };
  if (action.type === "back") {
    return { view: state.history.at(-1) ?? "home", history: state.history.slice(0, -1) };
  }
  if (action.view === state.view) return state;
  return { view: action.view, history: [...state.history, state.view] };
}
