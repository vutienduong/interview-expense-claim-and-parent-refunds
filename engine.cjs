/* Deterministic offline interview fixture. No network/ERP/bank integration. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DemoEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const APP_DATE = "2026-12-22";
  const POLICY = {
    id: "case-policy-v1",
    receiptThreshold: 2000,
    deadlineDays: 60,
    limit: { supervisor: 50000, manager: 200000, director: Infinity },
  };
  const fixtures = [
    {
      id: "C-001",
      type: "claim",
      title: "Grab ride",
      person: "EMP-101",
      expenseDate: "2026-12-16",
      submitted: "2026-12-19",
      currency: "SGD",
      minor: 3850,
      merchant: "Grab",
      receipt: "GR-1038",
      receiptPresent: true,
      approval: "supervisor",
      approvalValid: true,
      source: "HR app",
      cardStatus: "clear",
      note: "Receipt attached; approved by line manager. Date, IDs and normal checks are synthetic assumptions.",
    },
    {
      id: "C-002",
      type: "claim",
      title: "Team lunch",
      person: "EMP-102",
      expenseDate: "2026-12-18",
      submitted: "2026-12-20",
      currency: "SGD",
      minor: 6200,
      merchant: "Fixture Cafe",
      receipt: "R-220",
      receiptPresent: true,
      approval: "supervisor",
      approvalValid: true,
      source: "HR app",
      cardStatus: "clear",
      note: "Receipt ID also exists on October claim for S$26 from same employee. Other metadata is synthetic.",
    },
    {
      id: "C-003",
      type: "claim",
      title: "KL training hotel",
      person: "EMP-103",
      expenseDate: "2026-12-10",
      submitted: "2026-12-20",
      currency: "MYR",
      minor: 490000,
      sgdMinor: 148000,
      fxEvidence:
        "DEMO-FX-01: approx. SGD 1,480; illustrative, not a live rate",
      merchant: "Fixture Hotel KL",
      receipt: "KL-003",
      receiptPresent: true,
      approval: "supervisor",
      approvalValid: true,
      source: "HR app",
      cardStatus: "clear",
      note: "Approved by supervisor; amount converted with the case’s approximate SGD figure. Receipt/date assumptions are synthetic.",
    },
    {
      id: "R-004",
      type: "refund",
      title: "Cancelled class deposit",
      person: "PARENT-104",
      currency: "SGD",
      minor: 30000,
      source: "Student system",
      refundKey: "DEP-104",
      entitlement: "verified",
      verifiedPayee: "PARENT-104-REGISTERED",
      requestedPayee: "PARENT-104-OTHER",
      refundApproval: false,
      note: "Requested proxy differs from parent record. Aliases are fake.",
    },
    {
      id: "C-005",
      type: "claim",
      title: "Hawker centre meal",
      person: "EMP-105",
      expenseDate: null,
      submitted: "2026-12-20",
      currency: "SGD",
      minor: 1200,
      merchant: "Fixture Hawker",
      receipt: "HW-05",
      receiptPresent: true,
      approval: null,
      approvalValid: false,
      source: "HR app",
      cardStatus: "clear",
      note: "Handwritten receipt. Submission age and approval are not provided in case.",
    },
    {
      id: "C-006",
      type: "claim",
      title: "Parking",
      person: "EMP-106",
      expenseDate: "2026-12-17",
      submitted: "2026-12-19",
      currency: "SGD",
      minor: 840,
      merchant: "Fixture Parking",
      receipt: "PARK-006",
      receiptPresent: true,
      approval: "supervisor",
      approvalValid: true,
      source: "HR app",
      cardStatus: "clear",
      note: "Matching company card transaction is provided. Other fields assumed.",
    },
    {
      id: "R-007",
      type: "refund",
      title: "Mid-term withdrawal",
      person: "PARENT-107",
      currency: "SGD",
      minor: 200000,
      source: "Student system",
      refundKey: "FEE-107",
      entitlement: "pending",
      verifiedPayee: "PARENT-107-REGISTERED",
      requestedPayee: "PARENT-107-REGISTERED",
      refundApproval: false,
      siblingDebtMinor: 200000,
      siblingAgeDays: 75,
      debtReviewed: false,
      note: "Overdue sibling balance. No set-off policy in case; verify entitlement and review separately.",
    },
  ];
  const paid = [
    {
      id: "OCT-026",
      type: "claim",
      person: "EMP-102",
      merchant: "Fixture Cafe",
      receipt: "R-220",
      minor: 2600,
      currency: "SGD",
      status: "paid",
    },
  ];
  const card = [
    {
      id: "CC-0084",
      person: "EMP-106",
      merchant: "Fixture Parking",
      date: "2026-12-17",
      minor: 840,
      currency: "SGD",
    },
  ];
  function normalize(x) {
    return String(x || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }
  function positiveMinor(n) {
    return Number.isSafeInteger(n) && n > 0;
  }
  function sgd(c) {
    return c.currency === "SGD" && positiveMinor(c.minor)
      ? c.minor
      : c.currency !== "SGD" &&
          positiveMinor(c.minor) &&
          positiveMinor(c.sgdMinor) &&
          c.fxEvidence
        ? c.sgdMinor
        : null;
  }
  function daysBetween(a, b) {
    if (
      !a ||
      !b ||
      !/^\d{4}-\d{2}-\d{2}$/.test(a) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(b)
    )
      return null;
    let x = Date.parse(a + "T00:00:00Z"),
      y = Date.parse(b + "T00:00:00Z");
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      new Date(x).toISOString().slice(0, 10) !== a ||
      new Date(y).toISOString().slice(0, 10) !== b
    )
      return null;
    return (y - x) / 86400000;
  }
  function assess(c, state) {
    const reasons = [],
      checks = [];
    const add = (severity, label, detail, code) => {
      checks.push({ severity, label, detail, code });
      if (severity !== "PASS") reasons.push({ severity, label, detail, code });
    };
    let amount = sgd(c);
    if (!amount) {
      add(
        "RETURN",
        "Amount / currency",
        "Missing or invalid amount or FX evidence.",
        "AMOUNT",
      );
    } else
      add(
        "PASS",
        "Amount / currency",
        c.currency === "SGD"
          ? "SGD amount verified against fixture."
          : "FX evidence provided; illustrative fixture rate.",
        "AMOUNT",
      );
    if (c.type === "claim") {
      let possible = state.history.find(
        (h) =>
          h.status === "paid" &&
          h.person === c.person &&
          normalize(c.receipt) &&
          normalize(h.receipt) === normalize(c.receipt),
      );
      let peer = state.cases.find(
        (h) =>
          h.id !== c.id &&
          !state.rejected.includes(h.id) &&
          h.type === "claim" &&
          h.person === c.person &&
          normalize(c.receipt) &&
          normalize(h.receipt) === normalize(c.receipt),
      );
      if (possible || peer)
        add(
          "HOLD",
          "Duplicate receipt",
          "Same employee and receipt token: " +
            (possible || peer).id +
            ". Amount difference does not clear match.",
          "DUPLICATE",
        );
      else
        add(
          "PASS",
          "Duplicate receipt",
          "No exact receipt match in loaded history / batch.",
          "DUPLICATE",
        );
      let co = state.cards.find(
        (h) =>
          h.person === c.person &&
          h.currency === c.currency &&
          h.minor === c.minor &&
          normalize(h.merchant) === normalize(c.merchant) &&
          Math.abs(daysBetween(h.date, c.expenseDate) ?? 999) <= 2,
      );
      if (co)
        add(
          "HOLD",
          "Corporate card",
          "Matches " + co.id + "; do not reimburse before reviewing.",
          "CARD",
        );
      else if (c.cardStatus !== "clear")
        add("HOLD", "Corporate card", "Card coverage unresolved.", "CARD");
      else
        add(
          "PASS",
          "Corporate card",
          "No matching transaction in loaded fixture; assumed coverage.",
          "CARD",
        );
      let age = daysBetween(c.expenseDate, c.submitted);
      if (age === null || age < 0 || age > POLICY.deadlineDays)
        add(
          "RETURN",
          "Submission window",
          age === null
            ? "Expense/submission date missing or invalid."
            : "Age " + age + " days; allowed 0–60.",
          "DATE",
        );
      else add("PASS", "Submission window", age + " days, within 60.", "DATE");
      if (
        amount !== null &&
        amount > POLICY.receiptThreshold &&
        !c.receiptPresent
      )
        add(
          "RETURN",
          "Receipt requirement",
          "Receipt required above S$20.",
          "RECEIPT",
        );
      else
        add(
          "PASS",
          "Receipt requirement",
          amount !== null && amount <= POLICY.receiptThreshold
            ? "Receipt optional at or below S$20."
            : "Receipt present; extraction assumed supplied.",
          "RECEIPT",
        );
      if (
        !amount ||
        !c.approvalValid ||
        !Object.hasOwn(POLICY.limit, c.approval) ||
        amount > POLICY.limit[c.approval]
      )
        add(
          "RETURN",
          "Approval authority",
          !c.approvalValid
            ? "Missing verified approval."
            : "Approver limit insufficient for SGD amount.",
          "APPROVAL",
        );
      else
        add(
          "PASS",
          "Approval authority",
          "Verified " + c.approval + " approval covers this amount.",
          "APPROVAL",
        );
    } else if (c.type === "refund") {
      let existing = state.history.find(
        (h) =>
          h.type === "refund" &&
          h.status === "paid" &&
          h.refundKey === c.refundKey,
      );
      let peer = state.cases.find(
        (h) =>
          h.id !== c.id &&
          !state.rejected.includes(h.id) &&
          h.refundKey &&
          h.refundKey === c.refundKey,
      );
      if (!c.refundKey || existing || peer)
        add(
          "HOLD",
          "Refund obligation",
          "Missing or repeated obligation key.",
          "REFUND_DUP",
        );
      else
        add(
          "PASS",
          "Refund obligation",
          "No prior matching refund in loaded data.",
          "REFUND_DUP",
        );
      const verified =
        c.verification?.destination === c.verifiedPayee &&
        c.verification.original === c.requestedPayee &&
        c.verification.method === "Trusted callback";
      if (
        !c.verifiedPayee ||
        (c.verification && !verified) ||
        (!verified && c.verifiedPayee !== c.requestedPayee)
      )
        add(
          "HOLD",
          "Payee match",
          "Requested alias differs from trusted parent record.",
          "PAYEE",
        );
      else
        add(
          "PASS",
          "Payee match",
          verified
            ? "Independent callback confirmed the registered destination. Original request retained."
            : "Matches parent master record.",
          "PAYEE",
        );
      if (c.entitlement !== "verified")
        add(
          "HOLD",
          "Refund entitlement",
          "Withdrawal entitlement not yet verified.",
          "ENTITLEMENT",
        );
      else
        add(
          "PASS",
          "Refund entitlement",
          "Entitlement verified in fixture.",
          "ENTITLEMENT",
        );
      if (c.siblingDebtMinor > 0 && !c.debtReviewed)
        add(
          "HOLD",
          "Separate receivable",
          "Sibling overdue balance exists; authorized reviewer must confirm no automatic offset.",
          "DEBT",
        );
      else
        add(
          "PASS",
          "Separate receivable",
          "No unreviewed sibling balance. Never offset automatically.",
          "DEBT",
        );
      if (!c.refundApproval)
        add(
          "RETURN",
          "Refund approval",
          "Finance authorization not yet recorded.",
          "APPROVAL",
        );
      else
        add(
          "PASS",
          "Refund approval",
          "Simulated finance authorization captured.",
          "APPROVAL",
        );
    } else add("HOLD", "Type", "Unknown obligation type.", "TYPE");
    const outcome = reasons.some((r) => r.severity === "HOLD")
      ? "HOLD"
      : reasons.length
        ? "SEND BACK"
        : "PAY";
    return { outcome, checks, amount };
  }
  function newState() {
    return {
      version: 2,
      evaluated: false,
      cases: clone(fixtures),
      history: clone(paid),
      cards: clone(card),
      signed: {},
      rejected: [],
      batch: null,
      audit: [
        {
          at: APP_DATE + "T00:00:00Z",
          who: "SYSTEM",
          event: "FIXTURE_LOADED",
          detail:
            "Seven supplied cases, one paid claim and one corporate-card transaction loaded.",
        },
      ],
    };
  }
  function audit(s, who, event, detail) {
    s.audit.push({ at: new Date().toISOString(), who, event, detail });
  }
  function get(s, id) {
    const c = s.cases.find((c) => c.id === id);
    if (!c) throw Error("Unknown case");
    return c;
  }
  function locked(s, id) {
    return s.batch?.lines.some((x) => x.id === id) || s.rejected.includes(id);
  }
  function readySignature(c, a) {
    return JSON.stringify({ case: c, amount: a.amount, policy: POLICY.id });
  }
  function resolve(s, id, kind) {
    let c = get(s, id);
    if (locked(s, id)) throw Error("Case is locked");
    const key = id + ":" + kind;
    switch (key) {
      case "C-003:manager":
        c.approval = "manager";
        c.approvalValid = true;
        break;
      case "R-004:verify":
        c.verification = {
          method: "Trusted callback",
          original: c.requestedPayee,
          destination: c.verifiedPayee,
        };
        audit(
          s,
          "SIMULATED REVIEWER",
          "VERIFY_DESTINATION",
          id +
            " / requested " +
            c.requestedPayee +
            " / callback confirmed " +
            c.verifiedPayee,
        );
        c.refundApproval = true;
        break;
      case "C-005:supply":
        c.expenseDate = "2026-12-19";
        c.approval = "supervisor";
        c.approvalValid = true;
        break;
      case "R-007:review":
        c.entitlement = "verified";
        c.debtReviewed = true;
        c.refundApproval = true;
        break;
      default:
        throw Error("Resolution not permitted for this fixture");
    }
    delete s.signed[id];
    audit(
      s,
      "SIMULATED REVIEWER",
      "RESOLVE_EVIDENCE",
      id + " / " + kind + "; no master record, bank, or ERP changed.",
    );
    return assess(c, s);
  }
  function sign(s, id) {
    const c = get(s, id);
    if (locked(s, id)) throw Error("Case is locked");
    const a = assess(c, s);
    if (a.outcome !== "PAY") throw Error("Policy has blocked this case");
    const sig = readySignature(c, a);
    if (s.signed[id] === sig) return false;
    s.signed[id] = sig;
    audit(
      s,
      "SIMULATED FINANCE",
      "APPROVE_CASE",
      id + " / " + a.amount + " SGD cents",
    );
    return true;
  }
  function reject(s, id) {
    const c = get(s, id);
    if (locked(s, id)) throw Error("Case is locked");
    const a = assess(c, s);
    if (
      !a.checks.some(
        (q) => q.severity === "HOLD" && ["DUPLICATE", "CARD"].includes(q.code),
      )
    )
      throw Error(
        "Only supported confirmed duplicate/card fixtures can be rejected",
      );
    delete s.signed[id];
    s.rejected.push(id);
    audit(
      s,
      "SIMULATED FINANCE",
      "REJECT_CASE",
      id + "; duplicate/card fixture review confirmed.",
    );
  }
  function eligible(s) {
    return s.cases.filter(
      (c) =>
        !locked(s, c.id) &&
        assess(c, s).outcome === "PAY" &&
        s.signed[c.id] === readySignature(c, assess(c, s)),
    );
  }
  function createBatch(s) {
    if (s.batch) return s.batch;
    const es = eligible(s);
    if (!es.length)
      throw Error("No policy-cleared cases have simulated finance approval");
    const lines = es.map((c) => ({
      id: c.id,
      type: c.type,
      payee: c.verifiedPayee || c.person,
      amount: sgd(c),
      reference: "SIM-" + c.id,
      account:
        c.type === "claim"
          ? "Employee payable"
          : "Customer credit/refund liability",
    }));
    s.batch = {
      id: "SIM-BATCH-001",
      state: "STAGED",
      lines,
      total: lines.reduce((a, b) => a + b.amount, 0),
    };
    audit(
      s,
      "SIMULATED MAKER",
      "STAGE_BATCH",
      s.batch.id + " / " + lines.length + " obligations",
    );
    return s.batch;
  }
  function release(s) {
    if (!s.batch) throw Error("No batch");
    if (s.batch.state === "CONFIRMED" || s.batch.state === "PARTIAL")
      return false;
    if (s.batch.state !== "STAGED") throw Error("Batch not ready");
    for (const l of s.batch.lines) {
      let c = get(s, l.id),
        a = assess(c, s);
      if (
        l.payee !== (c.verifiedPayee || c.person) ||
        a.outcome !== "PAY" ||
        s.signed[l.id] !== readySignature(c, a) ||
        a.amount !== l.amount
      )
        throw Error("Evidence changed; release refused");
    }
    if (
      s.batch.total !== s.batch.lines.reduce((sum, l) => sum + l.amount, 0) ||
      new Set(s.batch.lines.map((l) => l.id)).size !== s.batch.lines.length
    )
      throw Error("Batch totals or IDs changed");
    s.batch.state = "CONFIRMED";
    audit(
      s,
      "SIMULATED BANK CHECKER",
      "CONFIRM_SIMULATION",
      s.batch.id + " / no funds moved",
    );
    return true;
  }
  function reconcile(s, partial = false) {
    const b = s.batch;
    if (!b || b.state !== "CONFIRMED" || b.lines.some((l) => l.result))
      throw Error("Confirm once before importing results");
    if (partial && b.lines.length < 2)
      throw Error("Partial settlement needs multiple payments");
    b.lines.forEach(
      (l, i) =>
        (l.result =
          partial && i === b.lines.length - 1 ? "UNKNOWN" : "SETTLED"),
    );
    if (partial) b.state = "PARTIAL";
    audit(
      s,
      "SIMULATED BANK",
      "IMPORT_RESULTS",
      b.lines.map((l) => l.reference + " " + l.result).join(", "),
    );
  }
  function lookup(s) {
    const b = s.batch,
      l = b?.lines.find((x) => x.result === "UNKNOWN");
    if (!l || b.state !== "PARTIAL") throw Error("No unresolved payment");
    l.result = "SETTLED";
    b.state = "CONFIRMED";
    audit(
      s,
      "SIMULATED BANK",
      "REFERENCE_LOOKUP",
      l.reference + " settled. No resubmission.",
    );
  }
  function readText(text) {
    const lines = text
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    const totals = lines.filter((x) => /^(?:grand +)?total\b/i.test(x));
    const m =
      totals.length === 1 &&
      totals[0].match(
        /^((?:grand +)?total)[: ]+((?:MYR|RM|SGD|S\$)) *([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:[.](\d{2}))?$/i,
      );
    return {
      merchant: lines[0] || "",
      receipt:
        text.match(/(?:receipt|invoice) *(?:no[.]?)?[:# ]+([^\s]+)/i)?.[1] ||
        "",
      date: text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] || "",
      currency: m ? (/MYR|RM/i.test(m[2]) ? "MYR" : "SGD") : "",
      total: m ? m[3].replaceAll(",", "") + "." + (m[4] || "00") : "",
    };
  }
  function preview(s, fields) {
    const c = get(s, "C-003");
    const { merchant, receipt, date, currency, total } = fields;
    if (
      !merchant.trim() ||
      !receipt.trim() ||
      !["SGD", "MYR"].includes(currency) ||
      !/^\d{1,7}([.]\d{1,2})?$/.test(total) ||
      Number(total) <= 0 ||
      daysBetween(date, c.submitted) === null
    )
      throw Error("Check all five fields before evaluation.");
    const minor = Math.round(Number(total) * 100);
    const sample = {
      ...c,
      expenseDate: date,
      merchant,
      receipt,
      currency,
      minor,
      sgdMinor: currency === "SGD" ? minor : Math.round((minor * 1480) / 4900),
      approval: "supervisor",
    };
    const result = assess(sample, s);
    result.matches =
      minor === c.minor &&
      currency === c.currency &&
      date === c.expenseDate &&
      receipt.toUpperCase() === c.receipt &&
      normalize(merchant) === normalize(c.merchant);
    if (!result.matches) result.outcome = "HOLD";
    return result;
  }
  function attachReceipt(s, fields) {
    const c = get(s, "C-003");
    if (s.batch || locked(s, c.id))
      throw Error("Reset the demo before changing staged evidence.");
    if (!preview(s, fields).matches) throw Error("Resolve differences first.");
    c.reviewedReceipt = {
      receipt: fields.receipt,
      merchant: fields.merchant,
      currency: fields.currency,
      date: fields.date,
      total: fields.total,
    };
    delete s.signed[c.id];
    audit(
      s,
      "SIMULATED REVIEWER",
      "RECEIPT_REVIEW",
      "C-003 / receipt fields matched after human review. Finance approval required.",
    );
  }
  function csv(s) {
    if (!s.batch) throw Error("Batch not created");
    return (
      "SIMULATION_ONLY,batch_id,case_id,ledger,amount_sgd,reference\n" +
      s.batch.lines
        .map((l) =>
          [
            "NOT_A_BANK_FILE",
            s.batch.id,
            l.id,
            l.account,
            (l.amount / 100).toFixed(2),
            l.reference,
          ].join(","),
        )
        .join("\n") +
      "\n"
    );
  }
  return {
    attachReceipt,
    readText,
    preview,
    reconcile,
    lookup,
    fixtures,
    paid,
    card,
    assess,
    newState,
    resolve,
    sign,
    reject,
    eligible,
    createBatch,
    release,
    csv,
    sgd,
    daysBetween,
    POLICY,
  };
});
