import {
  restaurantMenu,
  tables,
  pricedMenu,
  type Audience,
  type MenuItem,
  type Dish,
} from "./menuData.ts";

export const demo = !import.meta.env?.VITE_API_URL;
export type Role = "Owner" | "Cashier" | "Waiter";
export type Stage = "Paid" | "Preparing" | "Ready" | "Served";
export const stages: Stage[] = ["Paid", "Preparing", "Ready", "Served"];
export type Line = { dish: Dish; quantity: number };
export type Method = "Star Pay" | "Cash";
export type Order = {
  audience: Audience;
  id: string;
  table: number;
  ticket: number;
  items: Line[];
  total: number;
  stage: Stage;
  method: Method;
  created: number;
  source: "Counter" | "QR";
  mine: boolean;
  bono?: string;
  note: string;
};
export type Snapshot = {
  menu: MenuItem[];
  tables: number[];
  orders: Order[];
  user: string | null;
  role: Role | null;
  open: boolean;
};
export type Checkout = {
  audience: Audience;
  table: number;
  items: { id: number; quantity: number }[];
  note: string;
  phone: string;
  method: Method;
  source: Order["source"];
  requestId: string;
  expectedTotal?: number;
};
export type Payment = { id: string; status: "pending" | "paid" | "failed"; orderId?: string };
export type Credentials = { phone: string; password: string; name?: string };
export const total = (items: Line[]) => items.reduce((t, l) => t + l.dish.price * l.quantity, 0);

async function request<T>(
  path: string,
  data?: unknown,
  method = data ? "POST" : "GET",
): Promise<T> {
  const response = await fetch(import.meta.env.VITE_API_URL + path, {
    method,
    credentials: "include",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body)
    throw new Error(body?.message || "Service unavailable. Please try again.");
  return body;
}

// All sample state is confined to this browser tab. Never use this adapter for live sales.
let sample: Snapshot = {
  menu: restaurantMenu,
  tables,
  orders: [],
  user: null,
  role: null,
  open: true,
};
let nextDishId = Math.max(...restaurantMenu.map((d) => d.id)) + 1;
const pending = new Map<string, { input: Checkout; items: Line[] }>();
const payments = new Map<string, Payment>();
let serial = 1037;
const accounts = new Map<
  string,
  { name: string; verifier: string; salt: Uint8Array<ArrayBuffer>; receipts: Set<string> }
>();
let currentAccount: string | null = null;
async function testVerifier(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
function quote(input: Checkout) {
  const menu = pricedMenu(sample.menu, input.audience);
  const items = input.items.map(({ id, quantity }) => {
    const dish = menu.find((d) => d.id === id && d.available);
    if (!dish) throw new Error("Item unavailable. Please review your cart.");
    return { dish, quantity };
  });
  if (!sample.tables.includes(input.table) || !items.length)
    throw new Error("Check the table and items.");
  if (input.expectedTotal !== undefined && input.expectedTotal !== total(items))
    throw new Error("Menu price changed. Please review your cart.");
  return items;
}
function finish(input: Checkout, stage: Stage = "Paid", ago = 0, items = quote(input)) {
  let ticket = 1;
  while (sample.orders.some((o) => o.ticket === ticket && ["Paid", "Preparing"].includes(o.stage)))
    ticket++;
  const order: Order = {
    audience: input.audience,
    id: String(++serial),
    table: input.table,
    ticket,
    items,
    stage,
    method: input.method,
    source: input.source,
    note: input.note,
    mine: !ago && input.source === "QR",
    total: total(items),
    created: Date.now() - ago * 60000,
    bono: ago ? "1234" : String(1000 + Math.floor(Math.random() * 9000)),
  };
  if (order.mine && currentAccount) accounts.get(currentAccount)?.receipts.add(order.id);
  sample = { ...sample, orders: [order, ...sample.orders] };
  const payment: Payment = { id: input.requestId, status: "paid", orderId: order.id };
  pending.delete(input.requestId);
  payments.set(input.requestId, payment);
  return payment;
}
if (demo)
  stages
    .slice()
    .reverse()
    .forEach((stage, i) =>
      finish(
        {
          requestId: `example-${i}`,
          audience: i % 2 ? "Student" : "Staff",
          source: i % 2 ? "QR" : "Counter",
          method: i % 2 ? "Star Pay" : "Cash",
          table: [2, 8, 7, 3][i],
          note: "",
          phone: "",
          items: [
            { id: i + 1, quantity: 1 },
            { id: 36 + (i % 2), quantity: 1 },
          ],
        },
        stage,
        [37, 18, 9, 2][i],
      ),
    );

export const api = {
  async state() {
    return demo ? sample : request<Snapshot>("/state");
  },
  async auth(action: "register" | "login" | "staff", data: Credentials, preview?: Role) {
    if (!demo) return request<Snapshot>(`/auth/${action}`, data);
    if (action === "staff") {
      if (!preview) throw new Error("Choose a staff role.");
      return (sample = { ...sample, role: preview });
    }
    const key = data.phone.replace(/\D/g, "").slice(-9);
    const existing = accounts.get(key);
    const salt = existing?.salt ?? crypto.getRandomValues(new Uint8Array(16));
    const verifier = await testVerifier(data.password, salt);
    if (action === "register") {
      if (existing) throw new Error("Phone already registered. Please log in.");
      accounts.set(key, { name: data.name!, verifier, salt, receipts: new Set() });
    } else if (!existing || existing.verifier !== verifier)
      throw new Error("Check your details or register a demo account first.");
    currentAccount = key;
    const account = accounts.get(key)!;
    for (const order of sample.orders) if (order.mine) account.receipts.add(order.id);
    return (sample = {
      ...sample,
      user: account.name,
      orders: sample.orders.map((o) => ({ ...o, mine: account.receipts.has(o.id) })),
    });
  },
  async logout(staff: boolean) {
    if (!demo) return request<Snapshot>("/auth/logout", { staff });
    if (staff) return (sample = { ...sample, role: null });
    currentAccount = null;
    return (sample = {
      ...sample,
      user: null,
      orders: sample.orders.map((o) => ({ ...o, mine: false })),
    });
  },
  async checkout(input: Checkout): Promise<Payment> {
    if (!demo) return request("/payments", input);
    if (payments.has(input.requestId)) return payments.get(input.requestId)!;
    if (pending.has(input.requestId)) return { id: input.requestId, status: "pending" };
    if (!sample.open) throw new Error("Ordering is paused.");
    if (input.method === "Cash") return finish(input);
    pending.set(input.requestId, { input: { ...input, phone: "" }, items: quote(input) });
    return { id: input.requestId, status: "pending" };
  },
  async payment(id: string): Promise<Payment> {
    if (!demo) return request(`/payments/${encodeURIComponent(id)}`);
    return payments.get(id) ?? { id, status: "pending" };
  },
  simulate(id: string, approve: boolean) {
    if (!demo || !pending.has(id)) throw new Error("No pending payment.");
    const { input, items } = pending.get(id)!;
    if (approve) return finish(input, "Paid", 0, items);
    pending.delete(id);
    payments.set(id, { id, status: "failed" });
  },
  async advance(order: Order, bono?: string) {
    const stage = stages[stages.indexOf(order.stage) + 1];
    if (!demo)
      return request<Snapshot>(
        `/orders/${encodeURIComponent(order.id)}/stage`,
        { stage, bono },
        "PATCH",
      );
    const current = sample.orders.find((o) => o.id === order.id);
    if (!current || current.stage !== order.stage || !stage)
      throw new Error("This ticket has already been processed.");
    if (stage === "Served" && current.bono !== bono)
      throw new Error("Bono code does not match. Ask the customer to check it.");
    return (sample = {
      ...sample,
      orders: sample.orders.map((o) => (o.id === order.id ? { ...o, stage } : o)),
    });
  },
  async availability(open: boolean) {
    if (!demo) return request<Snapshot>("/restaurant", { open }, "PATCH");
    return (sample = { ...sample, open });
  },
  async save(dish: MenuItem) {
    if (!Object.values(dish.prices).some((price) => price !== null && price > 0))
      throw new Error("Set at least one menu price.");
    if (!demo)
      return request<Snapshot>(
        dish.id ? `/menu/${dish.id}` : "/menu",
        dish,
        dish.id ? "PUT" : "POST",
      );
    const menu = dish.id
      ? sample.menu.map((d) => (d.id === dish.id ? dish : d))
      : [...sample.menu, { ...dish, id: nextDishId++ }];
    return (sample = { ...sample, menu });
  },
  async deleteDish(id: number) {
    if (!demo) return request<Snapshot>(`/menu/${id}`, undefined, "DELETE");
    return (sample = { ...sample, menu: sample.menu.filter((d) => d.id !== id) });
  },
  async editTable(previous: number | null, number: number | null) {
    if (!demo)
      return request<Snapshot>(
        previous ? `/tables/${previous}` : "/tables",
        number ? { number } : undefined,
        number === null ? "DELETE" : previous ? "PUT" : "POST",
      );
    if (previous !== null && !sample.tables.includes(previous)) throw new Error("Table not found.");
    if (
      previous !== null &&
      (sample.orders.some((o) => o.table === previous && o.stage !== "Served") ||
        [...pending.values()].some((p) => p.input.table === previous))
    )
      throw new Error("This table has a pending payment or an unserved order.");
    if (
      number !== null &&
      (!Number.isInteger(number) || number < 1 || number > 999 || sample.tables.includes(number))
    )
      throw new Error("Choose an unused table number from 1 to 999.");
    const next = sample.tables.filter((n) => n !== previous);
    if (number !== null) next.push(number);
    if (!next.length) throw new Error("Keep at least one table.");
    return (sample = { ...sample, tables: next.sort((a, b) => a - b) });
  },
};
