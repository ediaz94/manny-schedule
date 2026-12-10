/* =====================================================================
   SCREENS (money) — the shared household budget.
   Overview · Bills · Spending log · Debts · Plan · By day · What if · Budget
   No household numbers live in this file: every amount and plan sentence
   comes from the encrypted setup file or live sync.
   ===================================================================== */
window.Screens = window.Screens || {};
(function (S) {
  const esc = UI.esc;
  const M = window.Money;

  function $$(v, cents) {
    const n = Math.abs(+v || 0);
    const s = n.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
    return (v < -0.004 ? "−$" : "$") + s;
  }
  function ord(d) { const s = ["th", "st", "nd", "rd"], v = d % 100; return d + (s[(v - 20) % 10] || s[v] || s[0]); }
  function curYM() { if (!App.ui.mYM) App.ui.mYM = M.thisYM(); return App.ui.mYM; }
  function subbar(title, back) {
    return '<div class="topbar sub"><a class="back" href="' + (back || "#/money") + '">‹</a><h1>' + esc(title) + '</h1><span style="width:30px"></span></div>';
  }
  function monthNav(ym) {
    return '<div class="dnav"><button class="dnav-b" data-act="mMonth" data-d="-1" aria-label="Previous month">‹</button>' +
      '<span class="datepill">' + esc(M.ymLabel(ym, true)) + '</span>' +
      '<button class="dnav-b" data-act="mMonth" data-d="1" aria-label="Next month">›</button></div>';
  }
  function bar(spent, budget) {
    const pct = budget > 0 ? Math.min(100, spent / budget * 100) : (spent > 0 ? 100 : 0);
    const cls = budget > 0 && spent > budget ? "over" : budget > 0 && spent > budget * 0.85 ? "near" : "";
    return '<div class="m-bar ' + cls + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>';
  }

  /* ===================== SETUP (first open) ===================== */
  function setup() {
    const syncing = window.Sync && Sync.enabled();
    return '<div class="screen">' + '<div class="topbar"><h1>Money</h1></div>' + '<div class="wrap">' +
      '<div class="m-hero"><div class="m-eyebrow">Our money plan</div>' +
        '<div class="m-hero-h">Where our money goes, and where we should be</div>' +
        '<p>Both paychecks, every bill, the debt plan and what we actually spend, in one place we both see.</p></div>' +
      '<div class="card2"><div class="card2-h">Unlock the plan</div>' +
        '<p class="muted">Type the setup code Manny got with the plan. You only do this once. ' +
        (syncing ? 'If your partner already unlocked it, it shows up here on its own within a few seconds.' : 'Turn on live sync in Settings and it shows up on your partner\'s phone too.') + '</p>' +
        '<input id="m_code" class="sel big-in tabnum" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX">' +
        '<button class="btn btn-primary big" data-act="mUnlock">Unlock</button>' +
        '<div id="m_err" class="pinerr"></div>' +
      '</div>' +
      '<p class="muted m-fine">Your numbers never go into the app\'s public code. They\'re stored on your phone and in your private sync room.</p>' +
      '</div></div>';
  }

  // A newer plan is waiting in the setup file: one phone types the code, the other gets it by sync.
  function updateCard() {
    if (!M.updateReady()) return "";
    return '<div class="card2 m-up"><div class="card2-h">The plan was updated</div>' +
      '<p class="muted m-tight">Type your setup code once to load the new plan. It replaces the budget and the plan dates on this phone, and your partner\'s phone gets it through live sync. Your spending log and paid check-offs stay.</p>' +
      '<input id="m_code" class="sel big-in tabnum" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX">' +
      '<button class="btn btn-primary big" data-act="mUnlock">Load the new plan</button>' +
      '<div id="m_err" class="pinerr"></div></div>';
  }

  /* ===================== OVERVIEW ===================== */
  S.money = function () {
    if (!M.seeded()) return setup();
    const ym = curYM(), m = M.month(ym), nm = M.name;
    const isNow = ym === M.thisYM();

    // hero: what's free after regular bills and everyday budgets, then what the plan does with it
    const free = m.free;
    const list = (a) => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
    const subs = [];
    if (m.extra > 0.5) subs.push("The plan puts " + $$(m.extra) + " extra on " + list(m.extraOn) + ".");
    if (m.planSave != null && m.planSave > 0.5) subs.push((subs.length ? "It puts " : "The plan puts ") + $$(m.planSave) + " into savings.");
    if (free < 0) subs.push("Cover the shortfall from savings, never a card.");
    else if (!subs.length) subs.push("Anything left goes to the current step of the plan.");
    const hero = '<div class="m-hero">' +
      '<div class="m-eyebrow">' + esc(M.ymLabel(ym)) + ' · ' + m.paychecks + ' paychecks each</div>' +
      '<div class="m-big tabnum ' + (free < 0 ? "neg" : "") + '">' + (free < 0 ? "Short " + $$(-free) : $$(free) + " free") + '</div>' +
      '<p class="m-hero-k">after every regular bill and everyday budget</p>' +
      '<p>' + esc(subs.join(" ")) + '</p></div>';

    const acct = (a) => {
      const x = m[a];
      return '<a class="m-acct" href="#/money/bills" data-act="mBillsFor" data-who="' + a + '">' +
        '<div class="m-acct-h">' + esc(nm(a)) + '’s account</div>' +
        '<div class="kv"><span>Comes in</span><b class="tabnum">' + $$(x.inc) + '</b></div>' +
        '<div class="kv"><span>Bills &amp; debts</span><b class="tabnum">−' + $$(x.fixed) + '</b></div>' +
        '<div class="kv"><span>Everyday budget</span><b class="tabnum">−' + $$(x.flex) + '</b></div>' +
        (x.extra > 0.5 ? '<div class="kv"><span>Plan’s extra on debt</span><b class="tabnum">−' + $$(x.extra) + '</b></div>' : "") +
        '<div class="kv m-left"><span>Left</span><b class="tabnum ' + (x.left < 0 ? "neg" : "pos") + '">' + $$(x.left) + '</b></div>' +
        '</a>';
    };
    let move = "";
    if (m.transfer) {
      const per = Math.ceil(m.transfer.amt / Math.max(1, m.paychecks));
      move = '<div class="m-move"><b>Move ' + $$(m.transfer.amt) + ' from ' + esc(nm(m.transfer.from)) + '’s account to ' + esc(nm(m.transfer.to)) + '’s</b>' +
        '<span>About ' + $$(per) + ' each payday, so every bill in ' + esc(nm(m.transfer.to)) + '’s account clears.</span></div>';
    } else if (m.manny.left < 0 && m.nicole.left < 0 && m.total < -0.5) {
      move = '<div class="m-move warn"><b>Both accounts need ' + $$(-m.total) + ' from savings this month</b><span>That covers every bill' + (m.extra > 0.5 ? " and the plan’s extra payments" : "") + '. Never put the gap on a card.</span></div>';
    }

    if (m.once > 0.5) move += '<div class="m-move"><b>One-time this month: ' + $$(m.once) + '</b><span>' + esc(m.onceList.map((l) => l.name).join(", ")) + '. Paid from savings, not from this month\'s paychecks.</span></div>';

    // where you should be
    const ns = M.nextStep();
    const ck = M.checkup();
    let stepHtml = "";
    if (ns) {
      const late = ns.ym < M.thisYM();
      stepHtml = '<a class="m-step" href="#/money/plan"><span class="m-stepn">' + ns.n + '</span><span class="m-step-b"><b>' + esc(ns.t) + '</b>' +
        '<small>Target ' + esc(M.ymLabel(ns.ym, true)) + '</small></span>' +
        '<span class="pill ' + (late ? "od" : "ok") + '">' + (late ? "behind" : "next") + '</span></a>';
    }
    let ckHtml;
    if (!ck.entered) {
      ckHtml = '<p class="muted m-tight">Type in your balances from your statements once a month and this shows whether you\'re ahead of the plan or behind it.</p>' +
        '<button class="btn btn-ghost" data-act="mBalances">Update balances</button>';
    } else {
      const status = ck.behind > ck.ahead + 50 ? '<span class="pill od">Behind by ' + $$(ck.behind - ck.ahead) + '</span>'
        : ck.ahead > ck.behind + 50 ? '<span class="pill ok">Ahead by ' + $$(ck.ahead - ck.behind) + '</span>'
        : '<span class="pill ok">On track</span>';
      const worst = ck.rows.filter((r) => r.diff != null && r.diff > 50).sort((a, b) => b.diff - a.diff).slice(0, 2)
        .map((r) => '<div class="kv"><span>' + esc(r.name) + '</span><b class="tabnum neg">' + $$(r.diff) + ' over plan</b></div>').join("");
      const cash = ck.cash ? '<div class="kv"><span>Savings (' + esc(M.ymLabel(ck.cash.ym, true)) + ')</span><b class="tabnum">' + $$(ck.cash.amt) +
        (ck.cashPlan != null ? ' <small class="muted">plan ' + $$(ck.cashPlan) + '</small>' : "") + '</b></div>' : "";
      ckHtml = '<div class="m-status">Debts vs plan ' + status + '</div>' + worst + cash +
        '<button class="link" data-act="mBalances">Update balances ›</button>';
    }

    // where the money went (everyday spending vs budget)
    const sp = M.spending(ym);
    const anyLogs = M.logs(ym).length > 0;
    const spRows = sp.filter((c) => c.amt > 0 || c.spent > 0).map((c) =>
      '<div class="m-cat"><div class="m-cat-h"><span>' + esc(c.name) + '</span><b class="tabnum ' + (c.over ? "neg" : "") + '">' + $$(c.spent) +
      (c.amt ? ' <small>of ' + $$(c.amt) + '</small>' : "") + '</b></div>' + (c.amt ? bar(c.spent, c.amt) : "") + '</div>').join("");

    // needs attention
    const flags = [];
    if (isNow) {
      const today = +DateU.today().slice(8, 10);
      const late = M.lines(ym).filter((l) => l.due && l.due < today && !M.isPaid(l.id, ym));
      if (late.length > 2) flags.push('<a href="#/money/bills"><b>' + late.length + ' bills</b> due earlier this month aren\'t checked off yet</a>, ' + $$(late.reduce((a, l) => a + l.amt, 0)) + ' in all.');
      else late.forEach((l) => flags.push('<b>' + esc(l.name) + '</b> was due the ' + ord(l.due) + ' and isn\'t checked off (' + esc(nm(l.acct)) + ').'));
    }
    sp.filter((c) => c.over && c.amt).forEach((c) => flags.push('<b>' + esc(c.name) + '</b> is ' + $$(c.spent - c.amt) + ' over its ' + $$(c.amt) + ' budget.'));
    const other = sp.find((c) => c.id === "other");
    if (other && other.spent > 0) flags.push($$(other.spent) + ' went to things that aren\'t in the plan.');
    ck.rows.filter((r) => r.diff != null && r.diff > 200).forEach((r) => flags.push('<b>' + esc(r.name) + '</b> is ' + $$(r.diff) + ' higher than the plan expected.'));
    const attention = flags.length
      ? '<div class="card2 m-attn"><div class="card2-h">Where we’re losing track</div><ul>' + flags.map((f) => '<li>' + f + '</li>').join("") + '</ul></div>'
      : "";

    return '<div class="screen">' + '<div class="topbar"><h1>Money</h1>' + monthNav(ym) + '</div>' + '<div class="wrap">' +
      updateCard() + hero +
      '<div class="m-accts">' + acct("manny") + acct("nicole") + '</div>' +
      move +
      attention +
      '<div class="sec-h">Where we should be</div>' +
      '<div class="card2">' + stepHtml + ckHtml + '</div>' +
      '<div class="sec-h">Where the money went</div>' +
      '<div class="card2">' + (anyLogs ? "" : '<p class="muted m-tight">Nothing logged for ' + esc(M.ymLabel(ym)) + ' yet. Log purchases as you go and this fills in.</p>') + spRows +
        '<button class="btn btn-primary big" data-act="mLog">Log a purchase</button></div>' +
      '<div class="tiles t4 m-tiles">' +
        '<a class="tile" href="#/money/bills">🧾<span>Bills</span></a>' +
        '<a class="tile" href="#/money/log">🛒<span>Spending</span></a>' +
        '<a class="tile" href="#/money/calendar">📅<span>By day</span></a>' +
        '<a class="tile" href="#/money/debts">📉<span>Debts</span></a>' +
        '<a class="tile" href="#/money/plan">🗺️<span>The plan</span></a>' +
        (M.model() ? '<a class="tile" href="#/money/whatif">🎚️<span>What if</span></a>' : "") +
      '</div>' +
      '<a class="btn btn-ghost big" href="#/money/budget">Edit the budget</a>' +
      '</div></div>';
  };

  /* ===================== BILLS ===================== */
  S.moneyBills = function () {
    if (!M.seeded()) return setup();
    const ym = curYM(), who = App.ui.mWho || "all";
    const isNow = ym === M.thisYM(), today = +DateU.today().slice(8, 10);
    const group = (acct) => {
      const a = M.account(ym, acct);
      const ls = a.lines.slice().sort((x, y) => (x.due || 99) - (y.due || 99));
      const amt = (l) => l.total != null ? l.total : l.amt;
      const paid = ls.filter((l) => M.isPaid(l.id, ym)).reduce((s, l) => s + amt(l), 0);
      const due = ls.reduce((s, l) => s + amt(l), 0);
      const rows = ls.map((l) => {
        const on = M.isPaid(l.id, ym);
        const late = isNow && !on && l.due && l.due < today;
        return '<div class="m-bill' + (on ? " paid" : "") + '">' +
          '<button class="check' + (on ? " on" : "") + '" data-act="mPaid" data-id="' + esc(l.id) + '" aria-label="Mark ' + esc(l.name) + ' paid">' + (on ? "✓" : "") + '</button>' +
          '<div class="m-bill-b"><b>' + esc(l.name) + '</b><small>' +
            (l.due ? "Due the " + ord(l.due) : "Due date not set") +
            (l.kind === "debt" && l.apr != null ? " · " + l.apr + "%" : "") + '</small>' +
            (l.extra > 0.5 ? '<span class="pill ok">Plan: ' + $$(l.extra) + ' extra</span>' : "") +
            (late ? '<span class="pill od">late</span>' : "") + '</div>' +
          '<b class="tabnum">' + $$(amt(l)) + '</b></div>';
      }).join("");
      return '<div class="sec-h">' + esc(M.name(acct)) + '’s account · ' + $$(paid) + ' of ' + $$(due) + ' paid</div>' +
        '<div class="card2 m-list">' + (rows || '<p class="muted">No bills.</p>') + '</div>';
    };
    return '<div class="screen">' + subbar("Bills", "#/money") + '<div class="wrap">' +
      '<div class="m-subnav">' + monthNav(ym) + '</div>' +
      UI.segmented([{ v: "all", t: "Both" }, { v: "manny", t: M.name("manny") }, { v: "nicole", t: M.name("nicole") }], who, "mWho") +
      '<p class="muted m-tight">Tap the circle when a bill is paid. Debt payments show what the plan pays that month, extra included.</p>' +
      (who !== "nicole" ? group("manny") : "") + (who !== "manny" ? group("nicole") : "") +
      '</div></div>';
  };

  /* ===================== SPENDING LOG ===================== */
  S.moneyLog = function () {
    if (!M.seeded()) return setup();
    const ym = curYM(), ls = M.logs(ym);
    const cats = {}; M.categories().forEach((c) => (cats[c.id] = c.name));
    const byWho = (a) => ls.filter((l) => l.acct === a).reduce((s, l) => s + (+l.amt || 0), 0);
    let lastDay = "";
    const rows = ls.map((l) => {
      const head = l.date !== lastDay ? '<div class="m-day">' + esc(DateU.fmt(l.date)) + '</div>' : "";
      lastDay = l.date;
      return head + '<div class="m-logrow" data-act="mLogMenu" data-id="' + esc(l.id) + '" role="button">' +
        '<div><b>' + esc(cats[l.cat] || "Other") + '</b><small>' + esc(M.name(l.acct)) + (l.note ? " · " + esc(l.note) : "") + '</small></div>' +
        '<b class="tabnum">' + $$(l.amt, true) + '</b></div>';
    }).join("");
    return '<div class="screen">' + subbar("Spending", "#/money") + '<div class="wrap">' +
      '<div class="m-subnav">' + monthNav(ym) + '</div>' +
      '<div class="stats"><div class="stat"><b class="tabnum">' + $$(byWho("manny")) + '</b><span>' + esc(M.name("manny")) + '</span></div>' +
        '<div class="stat"><b class="tabnum">' + $$(byWho("nicole")) + '</b><span>' + esc(M.name("nicole")) + '</span></div>' +
        '<div class="stat"><b class="tabnum">' + ls.length + '</b><span>purchases</span></div></div>' +
      '<button class="btn btn-primary big" data-act="mLog">Log a purchase</button>' +
      (rows ? '<div class="card2 m-list">' + rows + '</div>' : '<div class="empty">Nothing logged for ' + esc(M.ymLabel(ym)) + '. Groceries, eating out, gas, anything you buy with debit: log it here and the budget fills in.</div>') +
      '<p class="muted m-fine">Bills and debt payments don\'t go here. Check them off under Bills.</p>' +
      '</div></div>';
  };

  /* ===================== DEBTS ===================== */
  S.moneyDebts = function () {
    if (!M.seeded()) return setup();
    const ym = curYM();
    const rows = M.debts().map((d) => {
      const a = M.actualBal(d.id), start = +d.bal || 0;
      const plan = M.projBal(d.id, ym);
      const pct = start > 0 ? Math.max(0, Math.min(100, (1 - a.bal / start) * 100)) : 100;
      const done = a.bal <= 0.5;
      return '<div class="m-debt' + (done ? " done" : "") + '">' +
        '<div class="m-debt-h"><b>' + esc(d.name) + '</b><span class="pill">' + (d.apr != null ? d.apr + "%" : "") + '</span></div>' +
        '<div class="m-bar ok"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<div class="kv"><span>' + (a.entered ? "Balance (" + esc(M.ymLabel(a.ym, true)) + ")" : "Starting balance") + '</span><b class="tabnum">' + (done ? "Paid off" : $$(a.bal)) + '</b></div>' +
        (plan != null ? '<div class="kv"><span>Plan for ' + esc(M.ymLabel(ym, true)) + '</span><b class="tabnum">' + (plan <= 0 ? "Paid off" : $$(plan)) + '</b></div>' : "") +
        '<div class="kv"><span>' + esc(M.name(d.acct)) + ' · regular payment</span><b class="tabnum">' + $$(d.pmt) + '</b></div>' +
        (d.note ? '<small class="muted">' + esc(d.note) + '</small>' : "") +
        '</div>';
    }).join("");
    return '<div class="screen">' + subbar("Debts", "#/money") + '<div class="wrap">' +
      '<div class="m-subnav">' + monthNav(ym) + '</div>' +
      '<p class="intro">' + esc(M.text().debtsIntro || "Highest rate first. Every extra dollar goes to the top debt that isn't paid off yet.") + '</p>' +
      '<button class="btn btn-ghost big" data-act="mBalances">Update balances from statements</button>' +
      rows + '</div></div>';
  };

  /* ===================== PLAN ===================== */
  S.moneyPlan = function () {
    if (!M.seeded()) return setup();
    const now = M.thisYM();
    const rows = M.steps().map((s) => {
      const late = !s.done && s.ym < now;
      return '<div class="m-pstep' + (s.done ? " done" : "") + '">' +
        '<button class="check' + (s.done ? " on" : "") + '" data-act="mStep" data-n="' + s.n + '" aria-label="Mark step ' + s.n + ' done">' + (s.done ? "✓" : "") + '</button>' +
        '<div class="m-pstep-b"><b>' + s.n + '. ' + esc(s.t) + '</b>' + (s.d ? '<small>' + esc(s.d) + '</small>' : "") + '</div>' +
        '<span class="pill ' + (s.done ? "ok" : late ? "od" : "") + '">' + (s.done ? "Done" : esc(M.ymLabel(s.ym, true))) + '</span></div>';
    }).join("");
    return '<div class="screen">' + subbar("The plan", "#/money") + '<div class="wrap">' +
      (function () {
        const tx = M.text();
        return '<div class="m-hero"><div class="m-eyebrow">' + esc(tx.planEyebrow || "Our plan") + '</div>' +
          '<div class="m-hero-h">' + esc(tx.planHead || "One step at a time") + '</div>' +
          (tx.planBody ? '<p>' + esc(tx.planBody) + '</p>' : "") + '</div>';
      })() +
      updateCard() +
      '<p class="muted m-tight">Check off each step when it\'s done. Your partner sees it right away.</p>' +
      '<div class="card2 m-list">' + rows + '</div>' +
      ((M.text().habits || []).length ? '<div class="card2"><div class="card2-h">Habits that keep it on track</div><ul class="m-ul">' +
        M.text().habits.map((h) => '<li>' + esc(h) + '</li>').join("") + '</ul></div>' : "") +
      (M.model() ? '<a class="btn btn-ghost big" href="#/money/whatif">🎚️ What if something changes?</a>' : "") +
      '</div></div>';
  };

  /* ===================== BUDGET (edit) ===================== */
  S.moneyBudget = function () {
    if (!M.seeded()) return setup();
    const row = (col, r, amtTxt, sub) => '<button class="m-brow" data-act="mEdit" data-col="' + col + '" data-id="' + esc(r.id) + '">' +
      '<span><b>' + esc(r.name) + '</b><small>' + sub + '</small></span><b class="tabnum">' + amtTxt + '</b></button>';
    const inc = M.live("income").map((r) => row("income", r, $$(r.amt), esc(M.name(r.acct)) + " · " + (r.freq === "biweekly" ? "every two weeks" : "monthly"))).join("");
    const bills = M.live("bills").sort((a, b) => a.acct < b.acct ? -1 : 1).map((r) => row("bills", r, $$(r.amt), esc(M.name(r.acct)) + (r.due ? " · due the " + ord(r.due) : "") + (r.ends ? " · ends " + esc(M.ymLabel(r.ends, true)) : ""))).join("");
    const debts = M.debts().map((r) => row("debts", r, $$(r.pmt), esc(M.name(r.acct)) + " · " + r.apr + "%" + (r.due ? " · due the " + ord(r.due) : ""))).join("");
    const flex = M.live("flex").map((r) => row("flex", r, $$(r.amt), esc(M.name(r.acct)))).join("");
    const me = M.me();
    return '<div class="screen">' + subbar("Budget", "#/money") + '<div class="wrap">' +
      '<div class="card2"><div class="card2-h">This phone belongs to</div>' +
        UI.segmented([{ v: "manny", t: M.name("manny") }, { v: "nicole", t: M.name("nicole") }], me, "mMe") +
        '<p class="muted m-fine">Purchases you log start out on this person\'s account.</p></div>' +
      '<p class="muted m-tight">Tap anything to change it. Changes reach your partner\'s phone right away.</p>' +
      '<div class="sec-h">Money coming in</div><div class="card2 m-list">' + inc + '</div>' +
      '<div class="sec-h">Bills</div><div class="card2 m-list">' + bills + '<button class="link" data-act="mEdit" data-col="bills" data-id="">+ Add a bill</button></div>' +
      '<div class="sec-h">Debts (regular payment)</div><div class="card2 m-list">' + debts + '</div>' +
      '<div class="sec-h">Everyday budgets</div><div class="card2 m-list">' + flex + '<button class="link" data-act="mEdit" data-col="flex" data-id="">+ Add a budget</button></div>' +
      '<p class="muted m-fine">"Both" budgets count half against each account.</p>' +
      '</div></div>';
  };

  /* ===================== BY DAY ===================== */
  // Every paycheck, bill and payment on its day. "Both" also shows what's left in the two
  // checking accounts together, with savings topping up a short month the way the plan does.
  S.moneyCal = function () {
    if (!M.seeded()) return setup();
    const ym = curYM(), who = App.ui.mWho || "all", cal = M.calendar(ym);
    const start = (M.meta("cal") || {}).start || null;
    const isNow = ym === M.thisYM(), today = +DateU.today().slice(8, 10);
    const all = []; cal.days.forEach((d) => d.items.forEach((it) => all.push(it)));
    const sum = (f) => all.filter(f).reduce((a, it) => a + it.amt, 0);
    const mine = (it) => who === "all" || it.acct === who;
    const inTot = sum((it) => mine(it) && it.amt > 0), outTot = -sum((it) => mine(it) && it.amt < 0);
    // savings in and out, as the plan does it: cover a short month on the 1st, pay one-time costs, bank a surplus on the last payday
    const net = sum((it) => it.kind !== "once"), lastPay = cal.paydays[cal.paydays.length - 1] || cal.days.length;
    const moves = {};
    if (net < -0.5) moves[1] = [{ kind: "save", name: "From savings to cover this month", amt: -net }];
    if (net > 0.5) moves[lastPay] = [{ kind: "save", name: "To savings", amt: -net }];
    cal.days.forEach((d) => d.items.forEach((it) => { if (it.kind === "once") (moves[d.d] = moves[d.d] || []).unshift({ kind: "save", name: "From savings for: " + it.name, amt: -it.amt }); }));
    let run = start ? (start.manny || 0) + (start.nicole || 0) : null, low = null;
    const ico = { in: "💵", bill: "🧾", debt: "💳", flex: "🛒", once: "📌", plan: "⚡", save: "🏦" };
    const rows = cal.days.map((d) => {
      const its = (who === "all" ? (moves[d.d] || []).filter((x) => x.amt > 0) : []).concat(d.items.filter(mine)).concat(who === "all" ? (moves[d.d] || []).filter((x) => x.amt < 0) : []);
      if (run != null) { (moves[d.d] || []).forEach((x) => (run += x.amt)); d.items.forEach((x) => (run += x.amt)); if (low == null || run < low.v) low = { v: run, d: d.d }; }
      if (!its.length) return "";
      const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][DateU.dow(d.iso)];
      const pay = cal.paydays.indexOf(d.d) >= 0;
      return '<div class="mc-day' + (isNow && d.d === today ? " today" : "") + (isNow && d.d < today ? " past" : "") + '">' +
        '<div class="mc-h"><b>' + wd + ' ' + d.d + '</b>' + (pay ? '<span class="pill ok">Payday</span>' : "") +
          (who === "all" && run != null ? '<span class="mc-run tabnum' + (run < 0 ? " neg" : "") + '">' + $$(run) + ' in checking</span>' : "") + '</div>' +
        its.map((it) => '<div class="mc-it"><span>' + (ico[it.kind] || "•") + '</span><div><b>' + esc(it.name) + '</b>' +
          (it.acct ? '<small>' + esc(M.name(it.acct)) + (it.noDue ? " · date not set" : "") + '</small>' : "") + '</div>' +
          '<b class="tabnum ' + (it.amt > 0 ? "pos" : "") + '">' + (it.amt > 0 ? "+" : "−") + $$(Math.abs(it.amt), Math.abs(it.amt) % 1 > 0.004) + '</b></div>').join("") +
        '</div>';
    }).join("");
    return '<div class="screen">' + subbar("By day", "#/money") + '<div class="wrap">' +
      '<div class="m-subnav">' + monthNav(ym) + '</div>' +
      UI.segmented([{ v: "all", t: "Both" }, { v: "manny", t: M.name("manny") }, { v: "nicole", t: M.name("nicole") }], who, "mWho") +
      '<div class="stats"><div class="stat"><b class="tabnum">' + $$(inTot) + '</b><span>comes in</span></div>' +
        '<div class="stat"><b class="tabnum">' + $$(outTot) + '</b><span>goes out</span></div>' +
        (who === "all" && low ? '<div class="stat"><b class="tabnum' + (low.v < 0 ? " neg" : "") + '">' + $$(low.v) + '</b><span>lowest, on the ' + ord(low.d) + '</span></div>'
          : '<div class="stat"><b class="tabnum">' + cal.paydays.length + '</b><span>paydays</span></div>') + '</div>' +
      (who === "all" && start ? '<p class="muted m-tight">“In checking” is both checking accounts together. It starts each month at ' + $$((start.manny || 0) + (start.nicole || 0)) + ', the cushion for bills due before payday.</p>' : "") +
      '<div class="card2 m-list mc">' + (rows || '<p class="muted">Nothing this month.</p>') + '</div>' +
      '<p class="muted m-fine">Everyday spending is shown on the days the plan spreads it over. Change a due date or an amount under Edit the budget.</p>' +
      '</div></div>';
  };

  /* ===================== WHAT IF ===================== */
  // The plan's own model, run on the phone. Move a slider and see whether every month still gets paid.
  function wiState() {
    if (!App.ui.wi) App.ui.wi = { extra: 0, lines: {}, off: {}, yearly: {} };
    return App.ui.wi;
  }
  function wiOverrides(cfg) {
    const w = wiState(), ov = { lines: Object.assign({}, w.lines), groupsOff: Object.assign({}, w.off), yearly: Object.assign({}, w.yearly) };
    if (w.extra > 0 && cfg.extra) ov.extra = { from: cfg.extra.from, amt: w.extra };
    return ov;
  }
  function lab(ym) { return ym ? MoneyModel.label(ym) : "After " + "the plan’s last year"; }
  function wiChart(a, b) {
    const W = 340, H = 150, Lp = 40, Rp = 8, T = 8, B = 20, N = Math.min(72, a.rows.length - 1), CAP = 30000;
    const v = (r) => Math.min(CAP, r.cash);
    const vals = a.rows.slice(0, N + 1).map(v).concat(b.rows.slice(0, N + 1).map(v));
    const max = Math.max(1000, Math.max.apply(null, vals)), min = Math.min(0, Math.min.apply(null, vals));
    const X = (i) => Lp + i / N * (W - Lp - Rp), Y = (x) => T + (1 - (x - min) / (max - min)) * (H - T - B);
    const line = (r, col, wd, dash) => '<polyline fill="none" stroke="' + col + '" stroke-width="' + wd + '" stroke-linejoin="round"' + (dash ? ' stroke-dasharray="4 3"' : "") + ' points="' +
      r.rows.slice(0, N + 1).map((x) => X(x.i).toFixed(1) + "," + Y(v(x)).toFixed(1)).join(" ") + '"/>';
    const k = (x) => (x < 0 ? "−" : "") + "$" + (Math.abs(x) >= 1000 ? Math.round(Math.abs(x) / 1000) + "k" : Math.round(Math.abs(x)));
    let g = "";
    [min, 0, max].filter((x, i, arr) => arr.indexOf(x) === i && !(x === 0 && min < 0 && -min / (max - min) < 0.1)).forEach((x) => { g += '<line x1="' + Lp + '" x2="' + (W - Rp) + '" y1="' + Y(x) + '" y2="' + Y(x) + '" stroke="' + (x < 0 || (x === 0 && min < 0) ? "#A14545" : "#E0DBD2") + '"/><text x="' + (Lp - 5) + '" y="' + (Y(x) + 4) + '" text-anchor="end">' + k(x) + '</text>'; });
    for (let i = 1; i <= N; i += 12) g += '<text x="' + X(i) + '" y="' + (H - 5) + '" text-anchor="middle">' + a.rows[i].ym.slice(0, 4) + '</text>';
    return '<svg class="wi-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Savings over time: your sliders against the plan">' + g + line(b, "#8B7298", 1.6, true) + line(a, "#2E4A3F", 2.4) + '</svg>' +
      '<div class="wi-leg"><span><i style="background:#2E4A3F"></i>Your sliders</span><span><i style="background:#8B7298"></i>The plan</span><span class="muted">Savings, capped at $30k</span></div>';
  }
  function wiResults() {
    const cfg = M.model(); if (!cfg || !window.MoneyModel) return "";
    const you = MoneyModel.run(cfg, wiOverrides(cfg)), plan = MoneyModel.run(cfg, {});
    const e = you.ev;
    let cls, txt;
    if (you.minCash < -0.5) { cls = "bad"; txt = '<b>With these sliders, savings runs out in ' + lab(e.broke) + '.</b> At worst you are ' + $$(-you.minCash) + ' short (' + lab(you.minAt) + '). Find extra money or lower a cost until this turns green.'; }
    else if (you.minCash < cfg.floor1) { cls = "thin"; txt = '<b>Every month gets paid, but the cushion is thin.</b> Savings gets as low as ' + $$(you.minCash) + ' (' + lab(you.minAt) + '). All the high-rate debt is gone in ' + lab(e.hiDone) + '.'; }
    else { cls = "ok"; txt = '<b>The plan works.</b> Savings never drops below ' + $$(you.minCash) + ', and all the high-rate debt is gone in ' + lab(e.hiDone) + '.'; }
    const low = (r) => r.minCash < -0.5 ? '<span class="neg">Short ' + $$(-r.minCash) + '</span>' : $$(r.minCash);
    const row = (name, f) => '<tr><td>' + name + '</td><td class="tabnum">' + f(you) + '</td><td class="tabnum muted">' + f(plan) + '</td></tr>';
    const months = you.rows.slice(0, 37).map((x) => '<tr' + (x.notes.length ? ' class="ev"' : "") + '><td>' + esc(x.lab) + '</td><td class="tabnum' + (x.net < 0 ? " neg" : "") + '">' + $$(x.net) + '</td><td class="tabnum">' + (x.extra > 0.5 ? $$(x.extra) : "—") + '</td><td class="tabnum' + (x.cash < -0.5 ? " neg" : "") + '">' + $$(x.cash) + '</td></tr>' +
      (x.notes.length ? '<tr class="ev note"><td colspan="4">' + esc(x.notes.join("; ")) + '</td></tr>' : "")).join("");
    return '<div class="wi-verdict ' + cls + '">' + txt + '</div>' +
      '<div class="card2"><table class="wi-t"><thead><tr><th></th><th>Your sliders</th><th>The plan</th></tr></thead><tbody>' +
        row("High-rate debt gone", (r) => lab(r.ev.hiDone)) + row("Lowest savings", low) + row("Cards paid off", (r) => lab(r.ev.cards)) +
        row("House fund", (r) => lab(r.ev.house)) + row("Total interest", (r) => $$(r.interest)) + '</tbody></table></div>' +
      '<div class="card2">' + wiChart(you, plan) + '</div>' +
      '<details class="card2 wi-months"><summary>Month by month, first three years</summary><table class="wi-t"><thead><tr><th>Month</th><th>Left over</th><th>Extra to debt</th><th>Savings</th></tr></thead><tbody>' + months + '</tbody></table></details>';
  }
  S.moneyWhatIf = function () {
    if (!M.seeded()) return setup();
    const cfg = M.model();
    if (!cfg || !window.MoneyModel) return '<div class="screen">' + subbar("What if", "#/money") + '<div class="wrap">' + updateCard() + '<div class="empty">The what-if model arrives with the updated plan.</div></div></div>';
    const w = wiState();
    const cur = (sl) => w.lines[sl.k] != null ? w.lines[sl.k] : (cfg.lines.find((l) => l.k === sl.k) || {}).amt || 0;
    const slider = (id, label, min, max, step, val, note, dis) => '<label class="wi-f"><span>' + esc(label) + '<output id="' + id + '_o" class="tabnum">' + $$(val) + '</output></span>' +
      '<input type="range" class="wi-in" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"' + (dis ? " disabled" : "") + '>' + (note ? '<small>' + esc(note) + '</small>' : "") + '</label>';
    const ex = cfg.extra || {};
    let f = '<div class="card2"><div class="card2-h">Find the money</div>' + slider("wi_extra", ex.label || "Extra money a month", 0, ex.max || 2500, ex.step || 50, w.extra, ex.note) + '</div>';
    f += '<div class="card2"><div class="card2-h">Our choices and our budget</div>' +
      (cfg.toggles || []).map((t) => '<label class="chkrow"><input type="checkbox" class="wi-in" id="wi_g_' + esc(t.g) + '"' + (w.off[t.g] ? "" : " checked") + '> ' + esc(t.label) + '</label>').join("") +
      (cfg.sliders || []).map((sl) => slider("wi_l_" + sl.k, sl.label, sl.min, sl.max, sl.step, cur(sl), sl.note, sl.g && w.off[sl.g]) +
        (sl.yearly ? '<label class="chkrow"><input type="checkbox" class="wi-in" id="wi_y_' + esc(sl.k) + '"' + (w.yearly[sl.k] ? " checked" : "") + '> ' + esc(sl.yearly) + '</label>' : "")).join("") +
      '<button class="btn btn-ghost" data-act="mWiReset">Reset to the plan</button></div>';
    return '<div class="screen">' + subbar("What if", "#/money") + '<div class="wrap">' +
      '<p class="muted m-tight">Move a slider to see what it does to the plan. Nothing here changes your budget.</p>' +
      '<div id="wi_out">' + wiResults() + '</div>' + f +
      (cfg.foot ? '<p class="muted m-fine">' + esc(cfg.foot) + '</p>' : "") +
      '</div></div>';
  };
  // sliders update the results in place (a full re-render would drop the finger off the slider)
  document.addEventListener("input", function (e) {
    const el = e.target; if (!el.classList || !el.classList.contains("wi-in")) return;
    const w = wiState(), cfg = M.model(); if (!cfg) return;
    if (el.id === "wi_extra") w.extra = +el.value;
    else if (el.id.indexOf("wi_l_") === 0) w.lines[el.id.slice(5)] = +el.value;
    else if (el.id.indexOf("wi_g_") === 0) { w.off[el.id.slice(5)] = !el.checked; App.render(); return; }
    else if (el.id.indexOf("wi_y_") === 0) w.yearly[el.id.slice(5)] = el.checked;
    const o = document.getElementById(el.id + "_o"); if (o) o.textContent = $$(+el.value);
    const out = document.getElementById("wi_out"); if (out) out.innerHTML = wiResults();
  });

  /* ===================== ACTIONS ===================== */
  function val(id) { return ((document.getElementById(id) || {}).value || "").trim(); }
  function num(id) { const v = parseFloat(val(id).replace(/[$,]/g, "")); return isNaN(v) ? null : v; }
  function acctOpts(sel, withBoth) {
    return ["manny", "nicole"].concat(withBoth ? ["both"] : []).map((a) => '<option value="' + a + '"' + (a === sel ? " selected" : "") + '>' + esc(M.name(a)) + '</option>').join("");
  }

  window.MoneyActs = {
    async mUnlock() {
      const code = val("m_code"), err = document.getElementById("m_err");
      if (!code) { err.textContent = "Type the setup code first."; return; }
      err.textContent = "Unlocking…";
      const upd = M.seeded();
      try { await M.unlock(code); App.ui.wi = null; App.render(); UI.toast(upd ? "New plan loaded" : "Money plan unlocked"); }
      catch (e) { err.textContent = e.message === "code" ? "That code didn't work. Check it and try again." : "Couldn't load the plan. Check your connection and try again."; }
    },
    mWiReset() { App.ui.wi = null; App.render(); },
    mMonth(el) { App.ui.mYM = M.addYM(curYM(), +el.dataset.d); App.render(); },
    mWho(el) { App.ui.mWho = el.dataset.v; App.render(); },
    mBillsFor(el) { App.ui.mWho = el.dataset.who; location.hash = "#/money/bills"; },
    mMe(el) { M.setMe(el.dataset.v); App.render(); },
    mPaid(el) { M.togglePaid(el.dataset.id, curYM()); App.render(); },
    mStep(el) { M.toggleStep(+el.dataset.n); App.render(); },

    mLog() {
      const cats = M.categories();
      const me = M.me();
      const chips = cats.map((c, i) => '<label class="m-chip"><input type="radio" name="m_cat" value="' + esc(c.id) + '"' + (i === 0 ? " checked" : "") + '><span>' + esc(c.name) + '</span></label>').join("");
      UI.sheet("Log a purchase",
        '<label class="rfield"><span>Amount</span><input id="m_amt" class="sel big-in tabnum" inputmode="decimal" placeholder="$0.00" autocomplete="off"></label>' +
        '<div class="m-chips">' + chips + '</div>' +
        '<div class="m-2"><label class="rfield"><span>From whose account</span><select id="m_acct" class="sel">' + acctOpts(me) + '</select></label>' +
        '<label class="rfield"><span>Date</span><input id="m_date" type="date" class="sel" value="' + DateU.today() + '"></label></div>' +
        '<label class="rfield"><span>Note (optional)</span><input id="m_note" class="sel" placeholder="Publix, Chick-fil-A…" autocomplete="off"></label>' +
        '<button class="btn btn-primary big" id="m_save">Save</button>',
        (body, close) => {
          setTimeout(() => { const a = document.getElementById("m_amt"); if (a) a.focus(); }, 250);
          body.querySelector("#m_save").onclick = () => {
            const amt = num("m_amt");
            if (!amt || amt <= 0) return UI.toast("Type the amount");
            const cat = (body.querySelector('input[name="m_cat"]:checked') || {}).value || "other";
            M.addLog({ amt: Math.round(amt * 100) / 100, cat: cat, acct: val("m_acct") || me, date: val("m_date") || DateU.today(), note: val("m_note") });
            close(); App.render(); UI.toast("Logged " + $$(amt, true));
          };
        });
    },
    mLogMenu(el) {
      const id = el.dataset.id;
      UI.confirmDialog("Delete this purchase from the log?", () => { M.delLog(id); App.render(); UI.toast("Deleted"); }, "Delete");
    },

    mBalances() {
      const ym = M.thisYM();
      const ds = M.debts().filter((d) => M.actualBal(d.id).bal > 0.5);
      const c = M.actualCash();
      const rows = ds.map((d) => '<label class="m-balrow"><span>' + esc(d.name) + '<small>' + (M.projBal(d.id, ym) != null ? "Plan: " + $$(M.projBal(d.id, ym)) : "") + '</small></span>' +
        '<input id="mb_' + esc(d.id) + '" class="sel tabnum" inputmode="decimal" value="' + Math.round(M.actualBal(d.id).bal) + '"></label>').join("");
      UI.sheet("Balances for " + M.ymLabel(ym),
        '<p class="muted m-tight">Type each balance from your latest statement. Leave a number alone if it hasn\'t changed. Put 0 for anything paid off.</p>' +
        rows +
        '<label class="m-balrow"><span>Savings total<small>' + esc(M.text().cashNote || "All savings together") + ((M.projFor(ym) || {}).cash != null ? " · Plan: " + $$((M.projFor(ym) || {}).cash) : "") + '</small></span>' +
        '<input id="mb_cash" class="sel tabnum" inputmode="decimal" value="' + (c ? Math.round(c.amt) : "") + '" placeholder="$0"></label>' +
        '<button class="btn btn-primary big" id="mb_save">Save balances</button>',
        (body, close) => {
          body.querySelector("#mb_save").onclick = () => {
            let n = 0;
            ds.forEach((d) => {
              const v = num("mb_" + d.id);
              if (v == null) return;
              if (Math.abs(v - Math.round(M.actualBal(d.id).bal)) >= 1 || !M.actualBal(d.id).entered) { M.setBal(d.id, ym, v); n++; }
            });
            const cv = num("mb_cash");
            if (cv != null && (!c || Math.abs(cv - c.amt) >= 1)) { M.setCash(ym, cv); n++; }
            close(); App.render(); UI.toast(n ? "Balances saved" : "No changes");
          };
        });
    },

    mEdit(el) {
      const col = el.dataset.col, id = el.dataset.id;
      const r = id ? (M.rec(col, id) || {}) : {};
      const isDebt = col === "debts", isInc = col === "income", isFlex = col === "flex";
      const amtField = isDebt ? "pmt" : "amt";
      let f = '<label class="rfield"><span>Name</span><input id="me_name" class="sel" value="' + esc(r.name || "") + '"></label>' +
        '<div class="m-2"><label class="rfield"><span>' + (isDebt ? "Regular payment" : isInc ? "Amount each time" : "Monthly amount") + '</span><input id="me_amt" class="sel tabnum" inputmode="decimal" value="' + (r[amtField] != null ? r[amtField] : "") + '"></label>' +
        '<label class="rfield"><span>' + (isInc ? "Paid into" : "Comes out of") + '</span><select id="me_acct" class="sel">' + acctOpts(r.acct || M.me(), isFlex) + '</select></label></div>';
      if (!isInc && !isFlex) f += '<label class="rfield"><span>Due day of the month</span><input id="me_due" class="sel tabnum" inputmode="numeric" value="' + (r.due || "") + '" placeholder="1–31"></label>';
      if (isDebt) f += '<label class="rfield"><span>Interest rate (APR %)</span><input id="me_apr" class="sel tabnum" inputmode="decimal" value="' + (r.apr != null ? r.apr : "") + '"></label>';
      if (col === "bills") f += '<label class="rfield"><span>Last month (optional)</span><input id="me_ends" type="month" class="sel" value="' + esc(r.ends || "") + '"></label>';
      f += '<button class="btn btn-primary big" id="me_save">Save</button>';
      if (id && (col === "bills" || col === "flex")) f += '<button class="btn btn-ghost big danger" id="me_del">Remove</button>';
      UI.sheet(id ? "Edit " + (r.name || "") : (col === "flex" ? "Add a budget" : "Add a bill"), f, (body, close) => {
        body.querySelector("#me_save").onclick = () => {
          const nm = val("me_name"), amt = num("me_amt");
          if (!nm) return UI.toast("Give it a name");
          if (amt == null) return UI.toast("Type the amount");
          const upd = { name: nm, acct: val("me_acct") };
          upd[amtField] = amt;
          if (document.getElementById("me_due")) { const d = parseInt(val("me_due"), 10); upd.due = d >= 1 && d <= 31 ? d : null; }
          if (document.getElementById("me_apr")) { const a = num("me_apr"); if (a != null) upd.apr = a; }
          if (document.getElementById("me_ends")) upd.ends = val("me_ends") || null;
          if (!id && col === "bills") upd.cat = "other";
          M.saveItem(col, id || null, upd);
          close(); App.render(); UI.toast("Saved");
        };
        const del = body.querySelector("#me_del");
        if (del) del.onclick = () => { M.delItem(col, id); close(); App.render(); UI.toast("Removed"); };
      });
    }
  };
})(window.Screens);
