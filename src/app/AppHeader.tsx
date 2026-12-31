import { useRef, useState } from "react";
import type { User } from "firebase/auth";
import { ChevronDown, Eye, EyeOff, LogOut, RefreshCw, Settings, UserRound, X } from "lucide-react";
import Drawer from "@mui/material/Drawer";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import useMediaQuery from "@mui/material/useMediaQuery";
import { signOutUser } from "../shared/firebase/auth";
import type { Space } from "../shared/models/preferences";
import "./app-header.css";

function UserAvatar({ user }: { user: User }) {
  const [failed, setFailed] = useState(false);
  return user.photoURL && !failed
    ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <span className="user-avatar"><UserRound size={20} /></span>;
}

type Props = {
  user: User; space: Space; privacy: boolean; syncing: boolean; syncError: boolean;
  lastSyncedAt: Date | null; onSync: () => Promise<void>; onSettings: () => void; onPrivacy: () => void;
};

export function AppHeader({ user, space, privacy, syncing, syncError, lastSyncedAt, onSync, onSettings, onPrivacy }: Props) {
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [displayDate] = useState(() => new Date());
  const menuOrigin = useRef<{ scroll: number; anchor: HTMLElement | null; restore: boolean }>({ scroll: 0, anchor: null, restore: false });
  const mobile = useMediaQuery("(max-width:1023px)");
  const status = syncing ? "Syncing…" : syncError ? "Sync needs attention" : lastSyncedAt ? `Synced ${lastSyncedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : "Ready to sync";
  const settings = () => { menuOrigin.current.restore = false; setMenu(null); onSettings(); };
  const signOut = () => { setMenu(null); void signOutUser(); };
  const closeSheet = () => { menuOrigin.current.restore = true; setMenu(null); };
  const restoreOrigin = () => {
    if (!menuOrigin.current.restore) return;
    menuOrigin.current.restore = false;
    const { anchor, scroll } = menuOrigin.current;
    // The modal releases its body scroll lock after the exit callback. Restore
    // after that layout change, with focus prevented from scrolling the page.
    requestAnimationFrame(() => {
      anchor?.focus({ preventScroll: true });
      requestAnimationFrame(() => window.scrollTo({ top: scroll, behavior: "instant" }));
    });
  };
  return <>
    <header className="app-header shared-app-header">
      <div className="header-brand-block"><span className="mobile-app-wordmark">meown<b>tracker</b></span>
        <span className={`mobile-header-status ${syncError ? "sync-error" : ""}`} role="status"><i />{status}</span>
        <span className="task-space">{space} · {displayDate.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span>
      </div>
      <div className="user-actions">
        <button className="sync-button" type="button" aria-label={syncing ? "Syncing" : "Sync now"} title="Sync now" disabled={syncing} onClick={() => void onSync()}><RefreshCw size={18} className={syncing ? "spinning" : ""} aria-hidden="true" /><span className="header-sync-label">{syncing ? "Syncing…" : "Sync"}</span></button>
        <button className="mobile-header-settings" type="button" aria-label="Settings" title="Settings" onClick={settings}><Settings size={18} aria-hidden="true" /></button>
        <button type="button" className="user-menu-trigger" aria-label="User menu" title="Your account" aria-haspopup={mobile ? "dialog" : "menu"} aria-expanded={!!menu} onClick={event => { menuOrigin.current = { scroll: window.scrollY, anchor: event.currentTarget, restore: false }; setMenu(event.currentTarget); }}><UserAvatar key={user.uid} user={user} /><span>{user.displayName?.split(" ")[0] || "Account"}</span><ChevronDown size={14} aria-hidden="true" /></button>
      </div>
    </header>
    <Menu anchorEl={menu} open={!!menu && !mobile} onClose={() => setMenu(null)}>
      <MenuItem disabled>{user.displayName || "Signed in"}</MenuItem>
      <MenuItem onClick={settings}><Settings size={16} />&nbsp; Settings</MenuItem>
      <MenuItem onClick={signOut}><LogOut size={16} />&nbsp; Sign out</MenuItem>
    </Menu>
    <Drawer anchor="bottom" open={!!menu && mobile} onClose={closeSheet} className="account-sheet" ModalProps={{ disableRestoreFocus: true, onTransitionExited: restoreOrigin }}>
      <section role="dialog" aria-modal="true" aria-labelledby="account-sheet-title">
        <span className="account-sheet-handle" />
        <header><h2 id="account-sheet-title">Your account</h2><button type="button" aria-label="Close account menu" onClick={closeSheet}><X size={20} /></button></header>
        <div className="account-sheet-identity"><UserAvatar key={user.uid} user={user} /><div><strong>{user.displayName || "Google account"}</strong><small>{user.email || "Signed in"}</small></div></div>
        <button type="button" className="account-sheet-action" disabled={syncing} onClick={() => void onSync()}><RefreshCw size={18} className={syncing ? "spinning" : ""} />Sync now<small>{status}</small></button>
        <button type="button" className="account-sheet-action" onClick={settings}><Settings size={18} />Settings</button>
        <button type="button" className="account-sheet-action" aria-label="Privacy mode" aria-pressed={privacy} onClick={onPrivacy}>{privacy ? <Eye size={18} /> : <EyeOff size={18} />}Privacy mode<small>{privacy ? "On" : "Off"}</small></button>
        <button type="button" className="account-sheet-action sign-out" onClick={signOut}><LogOut size={18} />Sign out</button>
      </section>
    </Drawer>
  </>;
}
