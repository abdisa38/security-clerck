import { test } from "node:test";
import assert from "node:assert/strict";
import { api, demo } from "../src/app/api.ts";
import { pricedMenu, restaurantMenu } from "../src/app/menuData.ts";
import { existsSync } from "node:fs";

const input = {
  audience: "Staff",
  table: 7,
  items: [
    { id: 1, quantity: 2 },
    { id: 13, quantity: 1 },
  ],
  method: "Star Pay",
  source: "QR",
  note: "No peppers",
  phone: "0900000000",
};
const lookup = async (id) => (await api.state()).orders.find((o) => o.id === id);

test("Only confirmed payment produces a ticket; retry cannot duplicate it", async () => {
  assert.equal(demo, true);
  const before = (await api.state()).orders.length;
  const declined = await api.checkout({ ...input, requestId: "a" });
  assert.equal(declined.status, "pending");
  api.simulate(declined.id, false);
  assert.equal((await api.payment(declined.id)).status, "failed");
  assert.equal((await api.state()).orders.length, before);
  const request = { ...input, requestId: "b" };
  const pending = await api.checkout(request);
  api.simulate(pending.id, true);
  const confirmed = await api.payment(pending.id);
  assert.equal(confirmed.status, "paid");
  assert.deepEqual(await api.checkout(request), confirmed);
  assert.equal((await api.state()).orders.length, before + 1);
  assert.equal((await lookup(confirmed.orderId)).total, 600);
});

test("Same table: distinct tickets, released on ready, single-use bono", async () => {
  const counter = async (requestId) =>
    lookup(
      (await api.checkout({ ...input, phone: "", requestId, source: "Counter", method: "Cash" }))
        .orderId,
    );
  const first = await counter("cash1");
  const second = await counter("cash2");
  assert.equal(first.table, second.table);
  assert.notEqual(first.ticket, second.ticket);
  assert.notEqual(first.id, second.id);
  assert.equal(first.mine, false);
  await api.advance(first);
  await api.advance(await lookup(first.id));
  const ready = await lookup(first.id);
  assert.equal(ready.stage, "Ready");
  const third = await counter("cash3");
  assert.equal(third.ticket, first.ticket);
  await assert.rejects(api.advance(ready, "0000"), /does not match/);
  await api.advance(ready, first.bono);
  assert.equal((await lookup(first.id)).stage, "Served");
  await assert.rejects(api.advance(ready, first.bono), /processed/);
  assert.equal((await lookup(second.id)).stage, "Paid");
});

test("Demo login restores own receipts, not other accounts", async () => {
  const credentials = { name: "Test", phone: "0912345678", password: "demo-only" };
  await api.auth("register", credentials);
  const start = (await api.state()).orders.filter((o) => o.mine).length;
  assert.ok(start > 0);
  await api.logout(false);
  assert.equal((await api.state()).orders.filter((o) => o.mine).length, 0);
  await assert.rejects(api.auth("login", { ...credentials, password: "incorrect" }));
  await api.auth("login", credentials);
  assert.equal((await api.state()).orders.filter((o) => o.mine).length, start);
});

test("Pausing orders blocks new checkouts, not payments already in flight", async () => {
  await assert.rejects(
    api.checkout({ ...input, requestId: "old-price", expectedTotal: 10 }),
    /price changed/,
  );
  const card = await api.checkout({ ...input, requestId: "reserved", expectedTotal: 600 });
  await api.availability(false);
  await assert.rejects(api.checkout({ ...input, requestId: "paused" }), /paused/);
  api.simulate(card.id, true);
  assert.equal((await api.payment(card.id)).status, "paid");
  await api.availability(true);
});

test("Both boards retain the food and beverage prices in their printed row order", () => {
  const drinks = [50, 50, 50, 50, 30, 15, 30, 40, 30, 50, 50, 50, 30, 40, 55];
  assert.equal(new Set(restaurantMenu.map((item) => item.id)).size, 43);
  assert.deepEqual(
    pricedMenu(restaurantMenu, "Staff").map((d) => d.price),
    [
      250,
      120,
      50,
      120,
      150,
      100,
      120,
      120,
      50,
      120,
      140,
      100,
      100,
      150,
      150,
      110,
      130,
      250,
      200,
      130,
      150,
      150,
      110,
      120,
      120,
      150,
      ...drinks,
    ],
  );
  assert.deepEqual(
    pricedMenu(restaurantMenu, "Student").map((d) => d.price),
    [
      100,
      50,
      100,
      150,
      100,
      100,
      100,
      50,
      100,
      100,
      140,
      100,
      100,
      100,
      80,
      130,
      130,
      150,
      150,
      100,
      120,
      100,
      150,
      ...drinks,
    ],
  );
  for (const d of restaurantMenu)
    assert.ok(d.am && d.name && existsSync(`public${d.image}`), d.name);
});
test("Student checkout prices the student list and rejects staff-only items", async () => {
  await assert.rejects(
    api.checkout({ ...input, requestId: "restricted", audience: "Student" }),
    /unavailable/,
  );
  const sale = await api.checkout({
    ...input,
    items: [{ id: 2, quantity: 2 }],
    method: "Cash",
    source: "Counter",
    audience: "Student",
    requestId: "student1",
    expectedTotal: 200,
  });
  const order = await lookup(sale.orderId);
  assert.equal(order.total, 200);
  assert.equal(order.audience, "Student");
});
test("Menu item changes do not change an existing receipt", async () => {
  const state = await api.save({
    ...restaurantMenu[0],
    id: 0,
    name: "Test item",
    prices: { Student: 10, Staff: null },
  });
  const added = state.menu.at(-1);
  const sale = await api.checkout({
    ...input,
    method: "Cash",
    source: "Counter",
    requestId: "new-item",
    audience: "Student",
    items: [{ id: added.id, quantity: 2 }],
  });
  const edited = await api.save({ ...added, name: "Changed", prices: { Staff: 30, Student: 20 } });
  assert.equal(edited.menu.at(-1).prices.Student, 20);
  assert.ok(!(await api.deleteDish(added.id)).menu.some((d) => d.id === added.id));
  assert.equal((await lookup(sale.orderId)).items[0].dish.name, "Test item");
  assert.equal((await lookup(sale.orderId)).total, 20);
});
test("Table management prevents duplicate numbers and protects payments and active tickets", async () => {
  assert.ok((await api.editTable(null, 51)).tables.includes(51));
  await assert.rejects(api.editTable(null, 51), /unused/);
  const renumbered = await api.editTable(51, 52);
  assert.ok(renumbered.tables.includes(52) && !renumbered.tables.includes(51));
  const pending = await api.checkout({ ...input, table: 52, requestId: "table-test" });
  await assert.rejects(api.editTable(52, null), /pending/);
  api.simulate(pending.id, false);
  assert.ok(!(await api.editTable(52, null)).tables.includes(52));
  await assert.rejects(api.editTable(7, 53), /unserved/);
});
