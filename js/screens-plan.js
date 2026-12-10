/* =====================================================================
   SCREENS (planning) — Setup, Fintech, Weekly Review, Stats hub,
   More menu, Settings.
   ===================================================================== */
window.Screens = window.Screens || {};
(function (S) {
  const esc = UI.esc;
  function subbar(title, back) {
    return '<div class="topbar sub"><a class="back" href="' + (back || "#/more") + '">‹</a><h1>' + esc(title) + '</h1><span style="width:30px"></span></div>';
  }
  function topbar(title, right) { return '<div class="topbar"><h1>' + esc(title) + '</h1>' + (right || "") + '</div>'; }

  /* ===================== ONBOARDING / SETUP ===================== */
  S.onboard = function () {
    const p = Store.get().profile || {};
    const done = !!p.tracks; // true = re-running setup (prefill from saved profile)
    const v = (field, dflt) => UI.esc(String(done && p[field] != null ? p[field] : dflt));
    const tr = done ? p.tracks : { fitness: true, faith: true, meals: true, study: true, event: true };
    const trk = (k) => (done ? !!tr[k] : true) ? " checked" : "";
    const wd = done && p.workDays ? p.workDays : [1, 2, 3, 4, 5];
    const gd = done && p.gymDays ? p.gymDays : [1, 3, 5];
    const chips = (cls, sel) => '<div class="daychips">' + ["S", "M", "T", "W", "T", "F", "S"].map((d, i) =>
      '<label class="daychip"><input type="checkbox" class="' + cls + '" value="' + i + '"' + (sel.indexOf(i) >= 0 ? " checked" : "") + '><span>' + d + '</span></label>').join("") + '</div>';
    const track = (k, ico, label, sub) => '<label class="trackrow"><input type="checkbox" class="ob-track" value="' + k + '"' + trk(k) + '>' +
      '<span class="tk-b"><b>' + ico + ' ' + label + '</b><small>' + sub + '</small></span></label>';

    return '<div class="screen onboard"><div class="wrap">' +
      '<div class="ob-hero"><div class="ob-emoji">📋</div><h1>' + (done ? "Update your plan" : "Let’s build your plan") + '</h1>' +
      '<p class="muted">Answer a few questions and the app builds a daily schedule around your life. You can change anything later.</p></div>' +

      '<div class="ob-sec"><div class="ob-h">About you</div>' +
        '<label class="field"><span>Your first name</span><input id="ob_name" value="' + v("name", "") + '" placeholder="e.g. Nicole" autofocus></label>' +
        '<label class="field"><span>Partner’s name <small class="muted">(optional)</small></span><input id="ob_partner" value="' + v("partner", "") + '" placeholder="e.g. Manny"></label>' +
        '<label class="field"><span>Weight units</span><select id="ob_units" class="sel"><option value="lbs"' + (v("units", "lbs") === "lbs" ? " selected" : "") + '>pounds (lbs)</option><option value="kg"' + (v("units", "lbs") === "kg" ? " selected" : "") + '>kilograms (kg)</option></select></label>' +
      '</div>' +

      '<div class="ob-sec"><div class="ob-h">A big day to count down to <small class="muted">(optional)</small></div>' +
        '<label class="field"><span>What is it?</span><input id="ob_event" value="' + v("eventName", "") + '" placeholder="e.g. a trip, a 5K, a move"></label>' +
        '<label class="field"><span>When?</span><input type="date" id="ob_eventdate" value="' + v("eventDate", "") + '"></label>' +
      '</div>' +

      '<div class="ob-sec"><div class="ob-h">What do you want to track?</div>' +
        track("fitness", "🏋️", "Fitness", "Workouts, weight, the gym") +
        track("meals", "🍽️", "Meals & food", "Meal plan, recipes, calories") +
        track("faith", "🙏", "Faith", "Morning & evening prayer") +
        track("study", "📈", "Study / learning", "A daily focus block") +
        track("event", "📅", "A big day", "A countdown to your big day") +
      '</div>' +

      '<div class="ob-sec"><div class="ob-h">Your daily rhythm</div>' +
        '<div class="ob-2"><label class="field"><span>Wake up</span><input type="time" id="ob_wake" value="' + v("wake", "06:30") + '"></label>' +
        '<label class="field"><span>Lights out</span><input type="time" id="ob_sleep" value="' + v("sleep", "22:00") + '"></label></div>' +
      '</div>' +

      '<div class="ob-sec"><div class="ob-h">Work / main commitment</div>' +
        '<label class="field"><span>Call it</span><input id="ob_work" value="' + v("workLabel", "Work") + '" placeholder="Work, School, Clinicals…"></label>' +
        '<div class="ob-2"><label class="field"><span>Starts</span><input type="time" id="ob_workstart" value="' + v("workStart", "08:00") + '"></label>' +
        '<label class="field"><span>Ends</span><input type="time" id="ob_workend" value="' + v("workEnd", "17:00") + '"></label></div>' +
        '<div class="field"><span>Which days?</span>' + chips("ob-workday", wd) + '</div>' +
      '</div>' +

      '<div class="ob-sec"><div class="ob-h">Fitness <small class="muted">(if you picked it)</small></div>' +
        '<div class="field"><span>Gym / workout days</span>' + chips("ob-gymday", gd) + '</div>' +
        '<label class="field"><span>Usual workout time</span><input type="time" id="ob_gymtime" value="' + v("gymTime", "17:30") + '"></label>' +
        '<div class="ob-2"><label class="field"><span>Current weight</span><input id="ob_sw" type="number" inputmode="decimal" value="' + v("startWeight", "") + '"></label>' +
        '<label class="field"><span>Goal weight</span><input id="ob_tw" type="number" inputmode="decimal" value="' + v("targetWeight", "") + '"></label></div>' +
      '</div>' +

      '<div class="ob-sec"><div class="ob-h">Study / learning <small class="muted">(if you picked it)</small></div>' +
        '<label class="field"><span>What are you working on?</span><input id="ob_study" value="' + v("studyLabel", "") + '" placeholder="e.g. Nursing, Spanish, a certification"></label>' +
      '</div>' +

      '<div class="ob-sec"><div class="ob-h">Daily food goals</div>' +
        '<div class="ob-2"><label class="field"><span>Calories</span><input id="ob_cal" type="number" inputmode="numeric" value="' + v("calorieTarget", "2000") + '"></label>' +
        '<label class="field"><span>Protein (g)</span><input id="ob_prot" type="number" inputmode="numeric" value="' + v("proteinTarget", "150") + '"></label></div>' +
      '</div>' +

      '<button class="btn btn-primary big" data-act="saveSetup">' + (done ? "Rebuild my schedule" : "Create my schedule ✨") + '</button>' +
      (done ? '<button class="btn btn-ghost big" data-act="jumpToday">Cancel</button>' : '') +
      '<div style="height:30px"></div>' +
      '</div></div>';
  };

  /* ===================== FINTECH ===================== */
  S.fintech = function () {
    const st = Store.get();
    const wkMon = DateU.monday(DateU.today());
    const hrs = Store.fintechHoursWeek(wkMon);
    const target = DATA.profile.fintechWeeklyHours;
    const weeks = [];
    for (let i = 5; i >= 0; i--) { const m = DateU.addDays(wkMon, -7 * i); weeks.push({ label: DateU.fmtShort(m).split(" ")[1], value: +Store.fintechHoursWeek(m).toFixed(1) }); }
    let streak = 0; for (let i = 0; i < 60; i++) { const d = DateU.addDays(DateU.today(), -i); if (st.fintechSessions.some((s) => s.date === d)) streak++; else if (i > 0) break; }

    const groups = {};
    st.fintechMilestones.forEach((m) => { (groups[m.module] = groups[m.module] || []).push(m); });
    const modName = {}; DATA.fintechModules.forEach((m) => modName[m.id] = m.name);
    const ms = Object.keys(groups).map((mod) => {
      const items = groups[mod].map((m) =>
        '<label class="ms ' + (m.done ? "done" : "") + '"><button class="check ' + (m.done ? "on" : "") + '" data-act="milestone" data-id="' + m.id + '">' + (m.done ? "✓" : "") + '</button>' +
        '<span>' + esc(m.title) + '</span></label>').join("");
      const dn = groups[mod].filter((m) => m.done).length;
      return '<details class="msg"><summary>' + esc(modName[mod] || mod) + ' <span class="muted">' + dn + '/' + groups[mod].length + '</span></summary>' + items + '</details>';
    }).join("");

    return '<div class="screen">' + subbar("Fintech Study", "#/more") + '<div class="wrap">' +
      '<div class="guide" style="margin-bottom:12px">Your milestones are saved from before the wedding. Pick this back up whenever you\'re ready, or log the odd session.</div>' +
      '<button class="btn btn-primary big" data-act="logFintech">⏱ Log a study session</button>' +
      '<div class="fin-top">' +
        UI.ring(hrs / target, hrs.toFixed(1) + "h", "this week") +
        '<div class="fin-side"><div class="big tabnum">' + streak + ' 🔥</div><div class="muted">day streak</div>' +
          '<div class="muted" style="margin-top:8px">Target ' + target + ' h/week</div></div>' +
      '</div>' +
      '<div class="card2"><div class="card2-h">Hours per week <span class="muted">target ' + target + '</span></div>' + UI.barChart(weeks, { target: target }) + '</div>' +
      '<div class="sec-h">Milestones</div>' + ms +
      '</div></div>';
  };

  /* ===================== WEEKLY REVIEW ===================== */
  S.review = function () {
    const wk = DateU.monday(DateU.today());
    const end = DateU.addDays(wk, 6);
    const st = Store.get();
    const workouts = st.workoutLogs.filter((l) => l.completedAt && l.date >= wk && l.date <= end).length;
    let lunches = 0;
    for (let i = 0; i < 5; i++) { const d = DateU.addDays(wk, i); const ml = st.mealLogs[d]; if (ml && ml.lunch === "eaten") lunches++; }
    let prayerDays = 0;
    for (let i = 0; i < 7; i++) { const d = DateU.addDays(wk, i); const pl = st.dayLogs[d]; if (pl && (pl.prayerM || pl.prayerE)) prayerDays++; }
    const dn = Store.dateNightsInMonth(DateU.today().slice(0, 7));
    const saved = Store.reviewFor(wk) || {};
    const ta = (id, label, ph) => '<label class="rfield"><span>' + label + '</span><textarea id="' + id + '" rows="2" placeholder="' + ph + '">' + esc(saved[id] || "") + '</textarea></label>';

    const past = st.reviews.slice().sort((a, b) => a.week < b.week ? 1 : -1).slice(0, 6).map((r) =>
      '<div class="wrow"><span class="b tabnum">' + DateU.fmtShort(r.week) + ' – ' + DateU.fmtShort(DateU.addDays(r.week, 6)) + '</span><span class="muted">' + r.workouts + ' workouts · ' + (r.prayer != null ? r.prayer + ' prayer days' : (r.fintech || 0) + 'h') + '</span></div>').join("");

    return '<div class="screen">' + subbar("Weekly Review", "#/stats") + '<div class="wrap">' +
      '<p class="muted intro">Sunday, 5 minutes, be honest. This week: <b class="tabnum">' + DateU.fmtShort(wk) + ' – ' + DateU.fmtShort(end) + '</b>.</p>' +
      '<div class="stats4">' +
        '<div class="stat"><b class="tabnum">' + workouts + '/6</b><span>workouts</span></div>' +
        '<div class="stat"><b class="tabnum">' + lunches + '/5</b><span>lunches</span></div>' +
        '<div class="stat"><b class="tabnum">' + prayerDays + '/7</b><span>prayer days</span></div>' +
        '<div class="stat"><b class="tabnum">' + dn + '</b><span>date nights</span></div>' +
      '</div>' +
      '<div class="card2"><div class="card2-h">Reflection</div>' +
        ta("reflection_workouts", "Did I hit my workouts? If not, why?", "…") +
        ta("reflection_lunch", "Did I pack lunch all 5 days?", "…") +
        ta("reflection_wedding", "What did we get done together this week? What's next on our list?", "…") +
        ta("reflection_sleep", "How did I sleep on average?", "…") +
        ta("reflection_next_week_focus", "The one biggest pull on next week's calendar?", "…") +
        '<button class="btn btn-primary big" data-act="saveReview" data-week="' + wk + '" data-workouts="' + workouts + '" data-lunches="' + lunches + '" data-prayer="' + prayerDays + '">Save review</button>' +
      '</div>' +
      (past ? '<div class="sec-h">Past reviews</div>' + past : "") +
      '</div></div>';
  };

  /* ===================== STATS hub ===================== */
  S.stats = function () {
    const st = Store.get();
    const w = Store.latestWeight();
    const wkMon = DateU.monday(DateU.today());
    const workouts = st.workoutLogs.filter((l) => l.completedAt && l.date >= wkMon).length;
    const tasksOpen = window.Us ? Us.openTodos().length : 0;
    return '<div class="screen">' + topbar("Stats", "") + '<div class="wrap">' +
      '<div class="stats">' +
        '<div class="stat"><b class="tabnum">' + (w ? w.lbs : st.profile.startWeight) + '</b><span>weight</span></div>' +
        '<div class="stat"><b class="tabnum">' + workouts + '</b><span>workouts/wk</span></div>' +
        '<div class="stat"><b class="tabnum">' + tasksOpen + '</b><span>to-dos open</span></div>' +
      '</div>' +
      '<div class="menu">' +
        '<a class="mrow" href="#/weight"><span>⚖️ Weight &amp; body</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/workout/progress"><span>🏋️ Workout progress</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/review"><span>📊 Weekly review</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/workout/history"><span>📜 Workout history</span><span class="chev">›</span></a>' +
      '</div></div></div>';
  };

  /* ===================== MORE ===================== */
  S.more = function () {
    return '<div class="screen">' + topbar("More", "") + '<div class="wrap">' +
      '<div class="menu">' +
        '<a class="mrow" href="#/us"><span>💞 Us &amp; our to-dos</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/money"><span>💵 Money</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/meals/plan"><span>🌮 Plan this week\'s dinners</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/meals"><span>🍽️ Meals &amp; recipes</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/weight"><span>⚖️ Weight</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/fintech"><span>📈 Fintech study</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/faith"><span>🙏 Faith &amp; prayer</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/review"><span>📊 Weekly review</span><span class="chev">›</span></a>' +
        '<a class="mrow" href="#/settings"><span>⚙️ Settings</span><span class="chev">›</span></a>' +
      '</div>' +
      '<div class="madefor">' + (function () { const p = Store.get().profile; return "Made for " + esc(p.name || "you") + (p.partner ? " &amp; " + esc(p.partner) : "") + (window.Us && Us.married() && Us.married().days >= 0 ? " · married " + esc(Us.fmtDate(Us.married().wd)) : ""); })() + '</div>' +
      '</div></div>';
  };

  /* ===================== FOOD LIST (editable library) ===================== */
  S.foodList = function () {
    const db = Store.foodDb().slice().sort((a, b) => a.n.toLowerCase() < b.n.toLowerCase() ? -1 : 1);
    const rows = db.map((f) =>
      '<div class="frow" data-act="editFoodDb" data-id="' + f.id + '" role="button" data-s="' + esc((f.n + " " + (f.k || []).join(" ")).toLowerCase()) + '">' +
        '<div class="frow-b"><div class="fn">' + esc(f.n) + '</div><div class="fu">' + esc(f.u) + '</div></div>' +
        '<div class="fcal tabnum">' + f.cal + ' cal' + (f.p ? ' · ' + f.p + 'g' : '') + '</div>' +
        '<span class="chev">›</span></div>').join("");
    return '<div class="screen">' + subbar("Food List", "#/settings") + '<div class="wrap">' +
      '<p class="muted intro">These foods power the plain-English calorie lookup. Tap one to fix its numbers, or add your own.</p>' +
      '<input class="foodsearch" id="foodq" placeholder="🔎 Search foods…" autocomplete="off">' +
      '<button class="btn btn-primary" data-act="addFoodDb" style="margin-bottom:6px">➕ Add a food</button>' +
      '<div class="sec-h"><span id="foodcount">' + db.length + '</span> foods</div>' +
      rows +
      '<button class="btn btn-ghost" data-act="resetFoodDb" style="margin-top:18px">↺ Reset to the built-in list</button>' +
      '</div></div>';
  };

  /* ===================== SETTINGS ===================== */
  // Live-sync card — only shown when Firebase sync is configured in the build.
  function syncCard() {
    if (!window.Sync || !Sync.available()) return "";
    const partner = esc(Store.get().profile.partner || "your partner");
    if (!Sync.enabled()) {
      return '<div class="card2" id="syncCard"><div class="card2-h">Live sync</div>' +
        '<p class="muted">Keep your <b>to-do list, weekly dinner plan, grocery list and money plan</b> in step with ' + partner + ' automatically. Check off groceries together while you shop, and it updates on their phone within seconds. (Your food log and calories stay private to you.)</p>' +
        '<button class="btn btn-primary" data-act="startSync">🔗 Turn on live sync</button>' +
      '</div>';
    }
    const st = Sync.getStatus();
    const label = st === "live" ? "Live — synced with " + partner
      : st === "error" ? "Can’t reach sync — will retry"
      : st === "connecting" ? "Connecting…" : "Starting…";
    const cls = st === "live" ? "ok" : st === "error" ? "bad" : "wait";
    return '<div class="card2" id="syncCard"><div class="card2-h">Live sync</div>' +
      '<div class="syncpill ' + cls + '"><span class="syncdot"></span>' + esc(label) + '</div>' +
      '<button class="btn btn-ghost" data-act="sendJoinLink">📨 Send ' + partner + ' the join link</button>' +
      '<button class="btn btn-ghost" data-act="stopSync" style="margin-top:6px">Turn off live sync</button>' +
    '</div>';
  }

  S.settings = function () {
    const p = Store.get().profile;
    const hasPin = !!Store.get().pinHash;
    return '<div class="screen">' + subbar("Settings", "#/more") + '<div class="wrap">' +
      syncCard() +
      '<div class="card2"><div class="card2-h">Profile</div>' +
        '<div class="kv"><span>Name</span><b>' + esc(p.name) + '</b></div>' +
        '<div class="kv"><span>Height</span><b>' + Math.floor(p.heightIn / 12) + "′" + (p.heightIn % 12) + '″</b></div>' +
        '<div class="kv"><span>Starting weight</span><b>' + p.startWeight + ' lb</b></div>' +
        '<div class="kv"><span>Target weight</span><b>' + p.targetWeight + ' lb</b></div>' +
        '<div class="kv"><span>Daily calorie goal</span><b>' + (p.calorieTarget || 2100).toLocaleString() + ' cal</b></div>' +
        '<div class="kv"><span>Daily protein goal</span><b>' + (p.proteinTarget || 180) + ' g</b></div>' +
        '<div class="kv"><span>Married</span><b>' + (window.Us && Us.married() ? esc(Us.fmtDate(Us.married().wd)) : "") + '</b></div>' +
        '<button class="link" data-act="editProfile">Edit profile ›</button>' +
        '<button class="link" data-act="reSetup" style="display:block;margin-top:4px">↻ Re-run the setup questions</button>' +
      '</div>' +
      '<div class="card2"><div class="card2-h">Calorie lookup</div>' +
        '<p class="muted">The foods behind the plain-English calorie lookup — browse them all, fix any numbers, or add your own.</p>' +
        '<a class="btn btn-ghost" href="#/settings/foods">🍎 Food list (' + Store.foodDb().length + ')</a>' +
      '</div>' +
      '<div class="card2"><div class="card2-h">Security</div>' +
        '<p class="muted">A 4-digit PIN blocks casual access on a shared phone. It is not bank-grade — just a speed bump.</p>' +
        '<button class="btn btn-ghost" data-act="setPin">' + (hasPin ? "Change PIN" : "Set a PIN") + '</button>' +
        (hasPin ? ' <button class="btn btn-ghost" data-act="removePin">Remove PIN</button>' : "") +
      '</div>' +
      '<div class="card2"><div class="card2-h">Phone reminders</div>' +
        '<p class="muted">Real iPhone notifications — leave-for-work, defrost tonight\'s dinner (named per day), gym days, water checks, and the Friday weigh-in. Download the file, open it, tap <b>Add All</b> to put them in your Calendar. They run for six months, then stop on their own.</p>' +
        '<button class="btn btn-ghost" data-act="downloadICS">📅 Download reminders (.ics)</button>' +
        '<p class="muted" style="margin-top:8px;font-size:12.5px">Smarter nudges — like "you\'re behind on water" — show at the top of Today whenever you open the app. A free web app can\'t check your data in the background, so those only fire in-app.</p>' +
      '</div>' +
      '<div class="card2"><div class="card2-h">Your data</div>' +
        '<p class="muted">Everything lives on this device. Back it up here, or restore on a new phone.</p>' +
        '<button class="btn btn-ghost" data-act="exportData">⬇ Export backup (JSON)</button>' +
        '<button class="btn btn-ghost" data-act="importData">⬆ Import backup</button>' +
        '<button class="btn btn-ghost danger" data-act="resetAll">↺ Reset everything</button>' +
      '</div>' +
      '<div class="madefor">Manny\'s Plan · v29 · ' + esc(DateU.fmtShort(DateU.today())) + '</div>' +
      '</div></div>';
  };

})(window.Screens);
