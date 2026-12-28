import { useRef, useState } from "react";
import { Landmark, Plus, TrendingUp, Wallet } from "lucide-react";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { rupees } from "../../shared/formatMoney";
import { AccountDetailScreen } from "./AccountDetailScreen";
import { groupAccounts } from "./accountGroups";
import "./accounts-layout.css";

export function AccountsScreen({ onTransfer }: { onTransfer: () => void }) {
  const { accounts } = useFinance();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const returnScroll = useRef(0);
  function openAccount(id?: string) { returnScroll.current = window.scrollY; setSelectedId(id ?? null); setAdding(!id); window.scrollTo(0, 0); }
  const activeAccounts = accounts.filter(account => !account.archived);
  const bankTotal = activeAccounts.filter(account => account.type === "bank").reduce((total, account) => total + account.currentBalanceMinor, 0);
  const cashTotal = activeAccounts.filter(account => account.type === "cash").reduce((total, account) => total + account.currentBalanceMinor, 0);
  const investmentTotal = activeAccounts.filter(account => account.type === "investment").reduce((total, account) => total + account.currentBalanceMinor, 0);
  const creditUsed = activeAccounts.filter(account => account.type === "credit_card").reduce((total, account) => total + Math.max(0, -account.currentBalanceMinor), 0);
  const selectedAccount = activeAccounts.find(account => account.id === selectedId);
  if (adding || selectedAccount) return <AccountDetailScreen account={selectedAccount} onBack={() => { setAdding(false); setSelectedId(null); requestAnimationFrame(() => window.scrollTo(0, returnScroll.current)); }}/>
  return <section className="accounts-screen accounts-design">
    <div className="accounts-heading"><div><p>Bank, cash, credit card, and investment accounts. Changing a current balance records an adjustment entry.</p></div><div><button onClick={onTransfer}>↔ New transfer</button><button className="primary-button" onClick={() => openAccount()}><Plus size={17}/> Add account</button></div></div>
    <div className="accounts-summary"><article><small>Bank Balance</small><strong>{rupees(bankTotal)}</strong></article><article><small>Cash Wallet</small><strong>{rupees(cashTotal)}</strong></article><article><small>Credit Card Used</small><strong>{rupees(creditUsed)}</strong></article><article><small>Investments</small><strong>{rupees(investmentTotal)}</strong></article></div>
    {groupAccounts(activeAccounts).map(group => <section className="account-group" key={group.type} aria-labelledby={"account-group-" + group.type}>
    <h2 id={"account-group-" + group.type}>{group.title}</h2>
    <div className="accounts-grid">{group.accounts.map(account => {
      const active = account.paymentModes.some(mode => mode.enabled);
      return <button type="button" className={"account-card account-"+account.type} key={account.id} onClick={() => openAccount(account.id)} aria-label={"Edit " + account.name + " account"}>
        <span className="account-card-top"><span className="account-symbol">{account.type === "cash" ? <Wallet size={22}/> : account.type === "investment" ? <TrendingUp size={22}/> : <Landmark size={22}/>}</span><span><strong className="account-name">{account.name}</strong><small>{account.type.replace("_", " ")} · Opening {rupees(account.openingBalanceMinor)}</small></span><span className="account-card-balance"><strong>{rupees(account.currentBalanceMinor)}</strong><small>Edit balance</small></span></span>
        {account.type !== "cash" && account.type !== "investment" && <><span className="account-mode-row">{account.paymentModes.map(mode => <span className={mode.enabled ? "account-mode active" : "account-mode"} key={mode.id}>{mode.enabled ? "✓ " : "○ "}{mode.name}</span>)}</span><small className={active ? "account-hint" : "account-hint warning"}>{active ? "Tap to edit balance and payment modes" : "No active modes — transfer to Cash or another bank"}</small></>}
        {account.type === "investment" && <small className="account-hint">Invested funds · not available for payments</small>}
        {account.type === "cash" && <small className="account-hint">Cash is available in Quick Add and transfers</small>}
      </button>;
    })}</div></section>)}
    <aside className="accounts-transfer-callout"><div><h3>Move money between accounts?</h3><p>Transfer between distinct source and destination accounts.</p></div><button onClick={onTransfer}>Transfer</button></aside>
  </section>;
}
