const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  E = require("./engine.cjs");
const get = (s, id) => s.cases.find((c) => c.id === id);
const reason = (s, id, code) =>
  E.assess(get(s, id), s).checks.find((c) => c.code === code).severity;
test("seven decisions match sample disposition", () => {
  const s = E.newState();
  assert.deepEqual(
    s.cases.map((c) => E.assess(c, s).outcome),
    ["PAY", "HOLD", "SEND BACK", "HOLD", "SEND BACK", "HOLD", "HOLD"],
  );
});
test("amount mismatch still catches receipt reuse", () => {
  let s = E.newState();
  assert.equal(reason(s, "C-002", "DUPLICATE"), "HOLD");
  assert.equal(E.sgd(get(s, "C-002")), 6200);
});
test("card purchase blocks reimbursement", () =>
  assert.equal(reason(E.newState(), "C-006", "CARD"), "HOLD"));
test("FX uses approved SGD evidence and triggers approval limit", () => {
  let s = E.newState();
  assert.equal(E.sgd(get(s, "C-003")), 148000);
  assert.equal(reason(s, "C-003", "APPROVAL"), "RETURN");
  delete get(s, "C-003").fxEvidence;
  assert.equal(reason(s, "C-003", "AMOUNT"), "RETURN");
});
test("missing date and approval: receipt not required under threshold", () => {
  let s = E.newState();
  let c = get(s, "C-005");
  c.receiptPresent = false;
  assert.equal(reason(s, c.id, "RECEIPT"), "PASS");
  assert.equal(reason(s, c.id, "DATE"), "RETURN");
  assert.equal(reason(s, c.id, "APPROVAL"), "RETURN");
});
test("receipt boundary exactly 20 vs 20.01", () => {
  let s = E.newState(),
    c = get(s, "C-001");
  c.receiptPresent = false;
  c.minor = 2000;
  assert.equal(reason(s, c.id, "RECEIPT"), "PASS");
  c.minor = 2001;
  assert.equal(reason(s, c.id, "RECEIPT"), "RETURN");
});
test("approval tiers exact limits", () => {
  let s = E.newState(),
    c = get(s, "C-001");
  c.minor = 50000;
  assert.equal(reason(s, c.id, "APPROVAL"), "PASS");
  c.minor++;
  assert.equal(reason(s, c.id, "APPROVAL"), "RETURN");
  c.approval = "manager";
  c.minor = 200000;
  assert.equal(reason(s, c.id, "APPROVAL"), "PASS");
  c.minor++;
  assert.equal(reason(s, c.id, "APPROVAL"), "RETURN");
  c.approval = "director";
  assert.equal(reason(s, c.id, "APPROVAL"), "PASS");
});
test("60 day boundary and invalid date", () => {
  let s = E.newState(),
    c = get(s, "C-001");
  c.expenseDate = "2026-10-20";
  c.submitted = "2026-12-19";
  assert.equal(reason(s, c.id, "DATE"), "PASS");
  c.expenseDate = "2026-10-19";
  assert.equal(reason(s, c.id, "DATE"), "RETURN");
  c.expenseDate = "2026-02-30";
  assert.equal(reason(s, c.id, "DATE"), "RETURN");
});
test("refund alias mismatch blocks even with approval", () => {
  let s = E.newState();
  get(s, "R-004").refundApproval = true;
  assert.equal(E.assess(get(s, "R-004"), s).outcome, "HOLD");
  assert.throws(() => E.sign(s, "R-004"));
});
test("sibling balance can never silently offset refund", () => {
  let s = E.newState();
  E.resolve(s, "R-007", "review");
  assert.equal(E.sgd(get(s, "R-007")), 200000);
  assert.equal(get(s, "R-007").siblingDebtMinor, 200000);
  assert.equal(E.assess(get(s, "R-007"), s).outcome, "PAY");
});
test("duplicate refund key held", () => {
  let s = E.newState();
  s.history.push({ type: "refund", status: "paid", refundKey: "DEP-104" });
  E.resolve(s, "R-004", "verify");
  assert.equal(reason(s, "R-004", "REFUND_DUP"), "HOLD");
});
test("cannot stage before finance approval", () => {
  let s = E.newState();
  assert.throws(() => E.createBatch(s));
  assert.throws(() => E.sign(s, "C-002"));
});
test("separate checker and repeated requests idempotent", () => {
  let s = E.newState();
  assert.equal(E.sign(s, "C-001"), true);
  assert.equal(E.sign(s, "C-001"), false);
  const b = E.createBatch(s);
  assert.equal(b.total, 3850);
  assert.equal(E.createBatch(s), b);
  assert.equal(E.release(s), true);
  assert.equal(E.release(s), false);
  assert.equal(
    s.audit.filter((x) => x.event === "CONFIRM_SIMULATION").length,
    1,
  );
});
test("stale approval cannot be staged or released", () => {
  let s = E.newState();
  E.sign(s, "C-001");
  get(s, "C-001").minor++;
  assert.throws(() => E.createBatch(s));
  E.sign(s, "C-001");
  E.createBatch(s);
  get(s, "C-001").minor++;
  assert.throws(() => E.release(s));
});
test("resolve case, preserve evidence and reject duplicates", () => {
  let s = E.newState();
  for (const [id, k] of [
    ["C-003", "manager"],
    ["R-004", "verify"],
    ["C-005", "supply"],
    ["R-007", "review"],
  ]) {
    assert.equal(E.resolve(s, id, k).outcome, "PAY");
    E.sign(s, id);
  }
  E.sign(s, "C-001");
  E.reject(s, "C-002");
  E.reject(s, "C-006");
  let b = E.createBatch(s);
  assert.equal(b.lines.length, 5);
  assert.equal(b.total, 383050);
  assert.ok(!b.lines.some((l) => ["C-002", "C-006"].includes(l.id)));
  assert.ok(E.csv(s).includes("NOT_A_BANK_FILE"));
  assert.ok(E.release(s));
  assert.equal(s.rejected.length, 2);
});
test("invalid or zero amount fail closed", () => {
  let s = E.newState();
  get(s, "C-001").minor = 0;
  assert.equal(E.assess(get(s, "C-001"), s).outcome, "SEND BACK");
  assert.throws(() => E.sign(s, "C-001"));
});
test("original request survives verification and registered payee is bound at release", () => {
  const s = E.newState(),
    c = get(s, "R-004"),
    old = c.requestedPayee;
  E.resolve(s, c.id, "verify");
  assert.equal(c.requestedPayee, old);
  assert.equal(c.verification.destination, c.verifiedPayee);
  E.sign(s, c.id);
  const b = E.createBatch(s);
  assert.equal(b.lines[0].payee, c.verifiedPayee);
  b.lines[0].payee = old;
  assert.throws(() => E.release(s));
  c.verifiedPayee = "OTHER";
  assert.equal(reason(s, c.id, "PAYEE"), "HOLD");
});
test("partial results reconcile once by reference with no repeat payment", () => {
  const s = E.newState();
  E.resolve(s, "C-003", "manager");
  E.sign(s, "C-001");
  E.sign(s, "C-003");
  const b = E.createBatch(s);
  assert.throws(() => E.reconcile(s, true));
  E.release(s);
  E.reconcile(s, true);
  assert.deepEqual(
    b.lines.map((l) => l.result),
    ["SETTLED", "UNKNOWN"],
  );
  assert.equal(E.release(s), false);
  assert.throws(() => E.reconcile(s));
  E.lookup(s);
  assert.throws(() => E.lookup(s));
  assert.equal(b.lines.length, 2);
  assert.ok(b.lines.every((l) => l.result === "SETTLED"));
});
test("receipt review blocks a mismatch, detects missing fields and invalidates old approval", () => {
  const s = E.newState(),
    f = E.readText(
      "Fixture Hotel KL\nReceipt: KL-00@3\nDate: 2026-12-10\nTotal MYR 4,900.00",
    );
  assert.equal(f.total, "4900.00");
  assert.equal(E.preview(s, f).outcome, "HOLD");
  assert.throws(() => E.attachReceipt(s, f));
  f.receipt = "KL-003";
  assert.equal(E.preview(s, f).outcome, "SEND BACK");
  E.resolve(s, "C-003", "manager");
  E.sign(s, "C-003");
  E.attachReceipt(s, f);
  assert.equal(E.eligible(s).length, 0);
  assert.throws(() => E.preview(s, { ...f, date: "2026-02-30" }));
  assert.equal(E.readText("Total SGD 1.00\nTotal SGD 2.00").total, "");
  E.sign(s, "C-003");
  E.createBatch(s);
  assert.throws(() => E.attachReceipt(s, f));
});
