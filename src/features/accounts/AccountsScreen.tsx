import { useState } from "react";
import { Landmark, Plus, Wallet } from "lucide-react";
import { useFinance } from "../../state/FinanceStore";
import { rupees } from "../../state/preferences";
import { AccountDetailScreen } from "./AccountDetailScreen";
import "./accounts-layout.css";

export function AccountsScreen({ onTransfer }: { onTransfer: () => void }) {
  const { accounts } = useFinance();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const activeAccounts = accounts.filter(account => !account.archived);
  const bankTotal = activeAccounts.filter(account => account.type === "bank" || account.type === "investment").reduce((total, account) => total + account.currentBalanceMinor, 0);
  const cashTotal = activeAccounts.filter(account => account.type === "cash").reduce((total, account) => total + account.currentBalanceMinor, 0);
  const creditUsed = activeAccounts.filter(account => account.type === "credit_card").reduce((total, account) => total + Math.max(0, -account.currentBalanceMinor), 0);
  const selectedAccount = activeAccounts.find(account => account.id === selectedId);
  if (adding || selectedAccount) return <AccountDetailScreen account={selectedAccount} onBack={() => { setAdding(false); setSelectedId(null); }}/>
  return <section className="accounts-screen accounts-design">
    <div className="accounts-heading"><div><p>Configure which payment modes each bank account supports. Accounts without modes can transfer to Cash or another bank.</p></div><div><button onClick={onTransfer}>New transfer</button><button className="primary-button" onClick={() => setAdding(true)}><Plus size={17}/> Add account</button></div></div>
    <div className="accounts-summary"><article><small>Total Bank Balance</small><strong>{rupees(bankTotal)}</strong></article><article><small>Cash Wallet</small><strong>{rupees(cashTotal)}</strong></article><article><small>Credit Card Used</small><strong>{rupees(creditUsed)}</strong></article></div>
    <div className="accounts-grid">{activeAccounts.map(account => {
      const active = account.paymentModes.some(mode => mode.enabled);
      return <button type="button" className={"account-card account-"+account.type} key={account.id} onClick={() => setSelectedId(account.id)} aria-label={"Edit " + account.name + " account"}>
        <span className="account-card-top"><span className="account-symbol">{account.type === "cash" ? <Wallet size={22}/> : <Landmark size={22}/>}</span><span><strong className="account-name">{account.name}</strong><small>{account.type.replace("_", " ")}</small></span><strong>{rupees(account.currentBalanceMinor)}</strong></span>
        {account.type !== "cash" && <><span className="account-mode-row">{account.paymentModes.map(mode => <span className={mode.enabled ? "account-mode active" : "account-mode"} key={mode.id}>{mode.enabled ? "✓ " : "○ "}{mode.name}</span>)}</span><small className={active ? "account-hint" : "account-hint warning"}>{active ? "Tap to edit balance and payment modes" : "No active modes — transfer to Cash or another bank"}</small></>}
        {account.type === "cash" && <small className="account-hint">Cash is available in Quick Add and transfers</small>}
      </button>;
    })}</div>
  </section>;
}
