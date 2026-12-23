const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const html = fs.readFileSync("ClaimDesk-MVP.html", "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  (x) => x[1],
);
function boot(storage = new Map()) {
  const map = new Map(),
    tabs = ["queue", "payments", "audit", "policy"].map((name) => ({
      dataset: { tab: name },
      classList: { toggle() {} },
    }));
  const top = [
    "kpis",
    "cases",
    "detail",
    "payments",
    "audit",
    "policy",
    "queue",
    "toast",
    "reset",
    "run",
  ];
  const dynamic = [
    "approve",
    "resolve",
    "reject",
    "stage",
    "confirm",
    "csv",
    "auditDL",
  ];
  const location = {
    approve: "detail",
    resolve: "detail",
    reject: "detail",
    stage: "payments",
    confirm: "payments",
    csv: "payments",
    auditDL: "audit",
  };
  function el(id) {
    if (!map.has(id)) {
      const o = {
        innerHTML: "",
        textContent: "",
        classList: { toggle() {}, add() {}, remove() {} },
        querySelectorAll(sel) {
          return [...o.innerHTML.matchAll(/data-id="([^"]+)"/g)].map((x) => ({
            dataset: { id: x[1] },
          }));
        },
      };
      map.set(id, o);
    }
    return map.get(id);
  }
  top.forEach(el);
  const document = {
    querySelector(s) {
      const id = s.slice(1);
      if (id === "scan") return null;
      if (
        dynamic.includes(id) &&
        !el(location[id]).innerHTML.includes('id="' + id + '"')
      )
        return null;
      return el(id);
    },
    querySelectorAll(s) {
      return s === "[data-tab]" ? tabs : [];
    },
  };
  const localStorage = {
    getItem: (k) => storage.get(k) || null,
    setItem: (k, v) => storage.set(k, v),
  };
  const context = vm.createContext({
    document,
    localStorage,
    console,
    Intl,
    setTimeout: () => 0,
    clearTimeout() {},
    confirm: () => true,
  });
  scripts.forEach((s) => vm.runInContext(s, context));
  const select = (id) =>
    vm.runInContext("selected=" + JSON.stringify(id) + "; render()", context);
  const click = (id) => {
    assert.ok(
      document.querySelector("#" + id)?.onclick,
      "missing handler " + id,
    );
    document.querySelector("#" + id).onclick();
  };
  const read = () => JSON.parse([...storage.values()][0]);
  return { context, map, select, click, read, storage };
}
test("offline queue, approvals, batch and reset survive reload", () => {
  const d = boot();
  assert.equal(
    (d.map.get("cases").innerHTML.match(/data-id=/g) || []).length,
    7,
  );
  assert.match(d.map.get("detail").innerHTML, /Grab ride/);
  assert.match(d.map.get("cases").innerHTML, /PENDING/);
  assert.doesNotMatch(d.map.get("detail").innerHTML, /id="approve"/);
  d.click("run");
  assert.match(d.map.get("benchmark").innerHTML, /7 \/ 7/);
  d.select("C-002");
  assert.match(d.map.get("detail").innerHTML, /Paid in October/);
  assert.match(d.map.get("detail").innerHTML, /id="approve" disabled/);
  d.click("reject");
  d.select("C-006");
  d.click("reject");
  for (const id of ["C-003", "R-004", "C-005", "R-007"]) {
    d.select(id);
    d.click("resolve");
    assert.doesNotMatch(d.map.get("detail").innerHTML, /id="approve" disabled/);
    d.click("approve");
  }
  d.select("C-001");
  d.click("approve");
  d.click("stage");
  assert.equal(d.read().batch.lines.length, 5);
  assert.match(d.map.get("payments").innerHTML, /5 approved/);
  d.click("confirm");
  assert.equal(d.read().batch.state, "CONFIRMED");
  assert.match(d.map.get("payments").innerHTML, /3,830.50/);
  assert.match(d.map.get("payments").innerHTML, /id="confirm" disabled/);
  const reopened = boot(d.storage);
  assert.match(reopened.map.get("payments").innerHTML, /CONFIRMED/);
  assert.equal(
    reopened.read().audit.filter((a) => a.event === "CONFIRM_SIMULATION")
      .length,
    1,
  );
  reopened.click("reset");
  assert.equal(reopened.read().batch, null);
  assert.deepEqual(reopened.read().rejected, []);
});
