const E = DemoEngine,
  KEY = "claimdesk-interview-demo-v2";
let memoryOnly = false;
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    if (d?.version === 2 && Array.isArray(d.cases) && d.cases.length === 7)
      return d;
  } catch {
    memoryOnly = true;
  }
  return E.newState();
}
let state = load(),
  selected = state.cases[0].id,
  active = "queue";
const esc = (x) =>
  String(x ?? "—").replace(
    /[&<>"']/g,
    (m) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        m
      ],
  );
const fmt = (n) =>
  n === null
    ? "Unknown"
    : new Intl.NumberFormat("en-SG", {
        style: "currency",
        currency: "SGD",
      }).format(n / 100);
const pill = (x) =>
  '<span class="pill ' +
  esc(x.replace(/\s+/g, "-")) +
  '">' +
  esc(x) +
  "</span>";
const qs = (s) => document.querySelector(s);
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    memoryOnly = true;
  }
}
let to;
function toast(x) {
  clearTimeout(to);
  qs("#toast").textContent = x;
  qs("#toast").classList.remove("hidden");
  to = setTimeout(() => qs("#toast").classList.add("hidden"), 1700);
}
function phase(c) {
  if (!state.evaluated) return "PENDING";
  let line = state.batch?.lines.find((x) => x.id === c.id);
  if (line) return line.result || state.batch.state;
  if (state.rejected.includes(c.id)) return "REJECTED";
  if (E.eligible(state).some((x) => x.id === c.id)) return "APPROVED";
  return E.assess(c, state).outcome;
}
function tab(name) {
  active = name;
  for (const el of document.querySelectorAll("[data-tab]"))
    el.classList.toggle("active", el.dataset.tab === name);
  for (const n of ["queue", "scan", "payments", "audit", "policy"])
    qs("#" + n)?.classList.toggle("hidden", n !== name);
}
function action(fn) {
  try {
    fn();
    save();
    render();
  } catch (e) {
    toast(e.message);
  }
}
function fact(label, val) {
  return (
    '<div class="fact"><span>' +
    esc(label) +
    "</span><b>" +
    esc(val) +
    "</b></div>"
  );
}
const resolution = {
  "C-003": ["manager", "Record manager approval"],
  "R-004": ["verify", "Verify registered payee by callback"],
  "C-005": ["supply", "Add date and supervisor approval"],
  "R-007": ["review", "Verify entitlement, keep debt separate"],
};
function render() {
  const a = state.cases.map((c) => ({
    c,
    a: state.evaluated ? E.assess(c, state) : { amount: E.sgd(c) },
  }));
  const outstanding = a.filter(
    ({ c }) =>
      !state.rejected.includes(c.id) &&
      !state.batch?.lines.some((l) => l.id === c.id),
  );
  const pay = outstanding.filter((x) => x.a.outcome === "PAY").length,
    hold = outstanding.filter((x) => x.a.outcome === "HOLD").length,
    back = outstanding.filter((x) => x.a.outcome === "SEND BACK").length;
  qs("#kpis").innerHTML = [
    ["Requests loaded", 7, "Source case study"],
    [
      "Policy ready",
      state.evaluated ? pay - E.eligible(state).length : "—",
      state.evaluated ? "Awaiting Finance" : "Run policy checks",
    ],
    [
      "Hold / return",
      state.evaluated ? hold + " / " + back : "—",
      "Unresolved exceptions",
    ],
    [
      "Batch total",
      fmt(state.batch?.total ?? 0),
      state.batch
        ? state.batch.lines.every((l) => l.result === "SETTLED")
          ? "RECONCILED"
          : state.batch.state
        : "None; no money moved",
    ],
  ]
    .map(
      ([k, v, d]) =>
        '<div class="metric"><small>' +
        k +
        "</small><strong>" +
        v +
        "</strong><p>" +
        d +
        "</p></div>",
    )
    .join("");
  qs("#cases").innerHTML = a
    .map(
      ({ c, a }) =>
        '<button class="case ' +
        (c.id === selected ? "active" : "") +
        '" data-id="' +
        esc(c.id) +
        '" aria-label="' +
        esc(c.id + " " + c.title) +
        '"><div><strong>' +
        esc(c.title) +
        '</strong><span class="meta">' +
        esc(c.id + " · " + c.source) +
        '</span></div><div class="right"><span class="amount">' +
        esc(fmt(a.amount)) +
        "</span>" +
        pill(phase(c)) +
        "</div></button>",
    )
    .join("");
  for (const el of qs("#cases").querySelectorAll("[data-id]"))
    el.onclick = () => {
      selected = el.dataset.id;
      render();
      qs("#detail").scrollTop = 0;
      if (
        typeof matchMedia === "function" &&
        matchMedia("(max-width:900px)").matches
      )
        qs("#detail").scrollIntoView();
    };
  const c = state.cases.find((c) => c.id === selected),
    r = state.evaluated
      ? E.assess(c, state)
      : { amount: E.sgd(c), outcome: "PENDING", checks: [] },
    p = phase(c),
    isLocked = [
      "STAGED",
      "CONFIRMED",
      "PARTIAL",
      "REJECTED",
      "UNKNOWN",
      "SETTLED",
    ].includes(p),
    canSign =
      r.outcome === "PAY" && !isLocked && p !== "APPROVED" && !state.batch;
  let detail =
    c.type === "claim"
      ? [
          ["Original amount", c.currency + " " + (c.minor / 100).toFixed(2)],
          ["Receipt", c.receiptPresent ? c.receipt : "Not attached"],
          ["Expense date", c.expenseDate || "Missing"],
          ["Approval", c.approvalValid ? c.approval : "Missing"],
          ["Employee", c.person],
          ["Merchant", c.merchant],
        ]
      : [
          ["Parent ref", c.person],
          ["Obligation", c.refundKey],
          ["Trusted payee", c.verifiedPayee],
          ["Original request", c.requestedPayee],
          [
            "Destination",
            c.verification?.destination ||
              (c.verifiedPayee === c.requestedPayee
                ? c.verifiedPayee
                : "Pending review"),
          ],
          ["Entitlement", c.entitlement],
          [
            "Sibling balance",
            c.siblingDebtMinor
              ? fmt(c.siblingDebtMinor) + " / " + c.siblingAgeDays + " days"
              : "None stated",
          ],
        ];
  if (c.verification) detail.push(["Verification", c.verification.method]);
  if (c.reviewedReceipt)
    detail.push([
      "Reviewed OCR",
      c.reviewedReceipt.receipt +
        " · " +
        c.reviewedReceipt.currency +
        " " +
        c.reviewedReceipt.total,
    ]);
  if (c.fxEvidence) detail.push(["Conversion evidence", c.fxEvidence]);
  let acts =
    '<button class="primary" id="approve" ' +
    (!canSign ? "disabled" : "") +
    ">Approve as Finance</button>";
  const res = resolution[c.id];
  if (res && !isLocked && r.outcome !== "PAY" && !state.batch)
    acts += '<button id="resolve">' + esc(res[1]) + "</button>";
  if (["C-002", "C-006"].includes(c.id) && !isLocked && !state.batch)
    acts +=
      '<button class="reject" id="reject">Confirm match &amp; reject reimbursement</button>';
  const evidence = compare(c);
  qs("#detail").innerHTML =
    '<div class="detail-top"><div><span class="subtle">' +
    esc(c.id + " / " + c.type.toUpperCase()) +
    "</span><h2>" +
    esc(c.title) +
    '</h2></div><div class="right">' +
    pill(p) +
    "<h2>" +
    fmt(r.amount) +
    '</h2></div></div><div class="source-note">' +
    esc(c.note) +
    '</div><div class="facts">' +
    detail.map((x) => fact(...x)).join("") +
    "</div>" +
    evidence +
    "<h3>Policy trace</h3>" +
    [...r.checks]
      .sort(
        (a, b) => Number(a.severity === "PASS") - Number(b.severity === "PASS"),
      )
      .map(
        (q) =>
          '<div class="reason">' +
          pill(q.severity) +
          "<div><b>" +
          esc(q.label) +
          "</b><p>" +
          esc(q.detail) +
          "</p></div></div>",
      )
      .join("") +
    '<div class="actions"><p>Rule recommendation: <b>' +
    esc(r.outcome) +
    "</b>. " +
    (state.batch
      ? "Batch created; reset to prepare a different batch."
      : "An eligible recommendation cannot transfer money.") +
    "</p>" +
    acts +
    "</div>";
  if (!state.evaluated)
    qs("#detail").innerHTML =
      "<h2>" +
      esc(c.title) +
      '</h2><div class="source-note">' +
      esc(c.note) +
      '</div><div class="facts">' +
      detail.map((x) => fact(...x)).join("") +
      '</div><div class="notice">Awaiting policy checks. Select Run policy checks to evaluate all seven requests.</div>';
  else
    qs("#approve").onclick = () =>
      action(() => {
        E.sign(state, c.id);
        toast("Simulated finance approval recorded");
      });
  if (qs("#resolve"))
    qs("#resolve").onclick = () =>
      action(() => {
        E.resolve(state, c.id, res[0]);
        toast("Synthetic evidence added; rules recomputed");
      });
  if (qs("#reject"))
    qs("#reject").onclick = () =>
      action(() => {
        E.reject(state, c.id);
        toast("Reimbursement rejected in demo");
      });
  const eligible = state.evaluated ? E.eligible(state) : [],
    batch = state.batch;
  qs("#payments").innerHTML =
    '<h2>Payment batch simulator</h2><p class="muted">Only policy-ready, explicitly approved obligations are eligible. No actual payment credentials or bank format.</p><div class="flow"><div class="step"><b>Review</b>Verified evidence</div><div class="step"><b>Approval</b>' +
    (batch ? batch.lines.length : eligible.length) +
    ' approved</div><div class="step"><b>Maker</b>' +
    esc(batch ? "Batch prepared" : "Not staged") +
    '</div><div class="step"><b>Checker</b>' +
    esc(batch && batch.state !== "STAGED" ? "Confirmed offline" : "Pending") +
    '</div><div class="step"><b>Bank</b>No money moved</div></div><div class="actions"><button class="primary" id="stage" ' +
    (batch || !eligible.length ? "disabled" : "") +
    '>Stage approved batch</button><button id="confirm" ' +
    (!batch || batch.state !== "STAGED" ? "disabled" : "") +
    '>Confirm as bank checker</button><button id="csv" ' +
    (!batch ? "disabled" : "") +
    ">Download simulation CSV</button></div>" +
    (batch
      ? '<div class="section"><h3>' +
        esc(batch.id) +
        " " +
        pill(batch.state) +
        " · " +
        fmt(batch.total) +
        '</h3><div class="table-wrap"><table><thead><tr><th>Case</th><th>Payee reference</th><th>Demo ledger</th><th>Amount</th><th>Reference</th></tr></thead><tbody>' +
        batch.lines
          .map(
            (l) =>
              "<tr><td>" +
              esc(l.id) +
              "</td><td>" +
              esc(l.payee) +
              "</td><td>" +
              esc(l.account) +
              "</td><td>" +
              fmt(l.amount) +
              "</td><td>" +
              esc(l.reference) +
              (l.result ? " " + pill(l.result) : "") +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table></div></div>"
      : '<div class="section"><h3>Approved obligations ready for batch</h3>' +
        (eligible.length
          ? eligible
              .map(
                (c) =>
                  "<p>" +
                  esc(c.id + " · " + c.title) +
                  " — " +
                  fmt(E.sgd(c)) +
                  "</p>",
              )
              .join("")
          : '<p class="muted">Approve at least one eligible case in the review queue.</p>') +
        "</div>") +
    '<p class="notice">CSV is labeled NOT_A_BANK_FILE. Staging / confirmation do not post anything to Business Central or send any funds.</p>';
  if (batch?.state === "CONFIRMED" && !batch.lines[0].result)
    qs("#payments").innerHTML +=
      '<div class="actions"><button id="settle">Simulate full settlement</button>' +
      (batch.lines.length > 1
        ? '<button id="partial">Simulate one missing result</button>'
        : "") +
      "</div>";
  if (batch?.lines[0].result)
    qs("#payments").innerHTML +=
      '<div class="actions"><b>' +
      batch.lines.filter((l) => l.result === "SETTLED").length +
      " of " +
      batch.lines.length +
      " settled</b> " +
      (batch.state === "PARTIAL"
        ? '<button id="lookup">Check original bank reference</button> No retry until verified.'
        : "Reconciled without resubmission.") +
      "</div>";
  for (const [id, fn] of [
    ["settle", () => E.reconcile(state)],
    ["partial", () => E.reconcile(state, true)],
    ["lookup", () => E.lookup(state)],
  ]) {
    const btn = qs("#" + id);
    if (btn) btn.onclick = () => action(fn);
  }
  qs("#stage").onclick = () =>
    action(() => {
      E.createBatch(state);
      toast("Batch staged offline");
    });
  qs("#confirm").onclick = () =>
    action(() => {
      E.release(state);
      toast("Simulated checker confirmed: no funds moved");
    });
  qs("#csv").onclick = () =>
    download("claimdesk-SIMULATION-ONLY.csv", E.csv(state), "text/csv");
  qs("#audit").innerHTML =
    '<div class="bar" style="margin-top:0"><div><h2>Local audit trail</h2><small>Illustrative identities and local event timestamps · not tamper-proof</small></div><button id="auditDL">Download JSON</button></div>' +
    [...state.audit]
      .reverse()
      .map(
        (x) =>
          '<div class="audit-item"><small>' +
          esc(x.at) +
          "</small><div><b>" +
          esc(x.event) +
          "</b><small>" +
          esc(x.who) +
          "</small></div>" +
          esc(x.detail) +
          "</div>",
      )
      .join("");
  qs("#auditDL").onclick = () =>
    download(
      "claimdesk-audit-simulation.json",
      JSON.stringify(state.audit, null, 2),
      "application/json",
    );
  const benchmark = qs("#benchmark");
  if (benchmark)
    benchmark.innerHTML = state.evaluated
      ? evaluateBaseline()
      : "<p>Run policy checks to compare initial decisions with the seven reference labels.</p>";
  tab(active);
}
function download(name, data, type) {
  let u = URL.createObjectURL(new Blob([data], { type }));
  let a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
for (const el of document.querySelectorAll("[data-tab]"))
  el.onclick = () => tab(el.dataset.tab);
qs("#reset").onclick = () => {
  if (!confirm("Reset all synthetic cases and audit events?")) return;
  state = E.newState();
  if (typeof initLab === "function") initLab();
  selected = state.cases[0].id;
  active = "queue";
  save();
  render();
  toast("Fixture reset");
};
qs("#run").onclick = () =>
  action(() => {
    active = "queue";
    state.evaluated = true;
    const count = state.cases.length;
    state.audit.push({
      at: new Date().toISOString(),
      who: "SYSTEM",
      event: "POLICY_CHECK",
      detail: count + " cases assessed against " + E.POLICY.id,
    });
    toast(count + " cases evaluated. No payments made.");
  });
if (typeof initLab === "function") initLab();
render();
if (memoryOnly)
  toast("Local storage unavailable: progress lasts for this open page only.");
function compare(c) {
  if (!state.evaluated) return "";
  const card = c.id === "C-006";
  if (!card && c.id !== "C-002") return "";
  const old = card ? state.cards[0] : state.history[0];
  return (
    '<div class="comparison"><b>' +
    (card ? "Company card match" : "Possible duplicate · same receipt number") +
    '</b><div class="pair">' +
    fact("Current claim", c.receipt + " · " + fmt(c.minor)) +
    fact(
      card ? "Company card · " + old.date : "Paid in October · " + old.id,
      (old.receipt || old.id) + " · " + fmt(old.minor),
    ) +
    "</div></div>"
  );
}

function evaluateBaseline() {
  const baseline = E.newState();
  const expected = [
    "PAY",
    "HOLD",
    "SEND BACK",
    "HOLD",
    "SEND BACK",
    "HOLD",
    "HOLD",
  ];
  const results = baseline.cases.map((c) => E.assess(c, baseline).outcome);
  const matched = results.filter((x, i) => x === expected[i]).length;
  const unsafe = results.filter(
    (x, i) => x === "PAY" && x !== expected[i],
  ).length;
  return (
    '<div class="pair">' +
    fact("Initial decisions matching the reference", matched + " / 7") +
    fact("Unsafe PAY recommendations", unsafe) +
    "</div><p>Seven synthetic cases only. These regression checks do not establish 95% accuracy on real requests.</p><details><summary>Compare initial decisions</summary><table><thead><tr><th>Case</th><th>Expected</th><th>Actual</th></tr></thead><tbody>" +
    baseline.cases
      .map(
        (c, i) =>
          "<tr><td>" +
          esc(c.title) +
          "</td><td>" +
          expected[i] +
          "</td><td>" +
          pill(results[i]) +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></details>"
  );
}
