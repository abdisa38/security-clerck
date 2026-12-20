import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { QRCodeSVG } from "qrcode.react";
import {
  Plus,
  Printer,
  ArrowRight,
  ShoppingBag,
  LogOut,
  Download,
  Search,
  Pencil,
  TicketCheck,
  ClipboardList,
  Trash2,
  ChartNoAxesCombined,
  QrCode,
  BookOpen,
  Utensils,
  PanelLeft,
  CheckCheck,
  Clock3,
  ChefHat,
  X,
  ShoppingCart,
  ImageUp,
  type LucideIcon,
} from "lucide-react";
import { api, demo, stages, total, type Order, type Stage } from "./api";
import { categories, pad, photos, audiences, type MenuItem } from "./menuData";
import { useStore } from "./store";
import Account from "./Account";
import Brand, { MenuSwitch, Modal, Price, Stepper } from "./ui";
import { Lines } from "./Orders";

function Ticket({ order: o }: { order: Order }) {
  const { role, update, setReceipt } = useStore();
  const [verify, setVerify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = ["Paid", "Preparing"].includes(o.stage);
  const cashier = role === "Cashier";
  async function advance(code?: string) {
    setBusy(true);
    setError("");
    try {
      update(await api.advance(o, code));
      setVerify(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="panel stack">
      <div className="row justify-between">
        <h3>
          Table {pad(o.table)} · #{o.id}
        </h3>
        <span className={"status " + o.stage}>{o.stage}</span>
      </div>
      <p className="muted text-sm">
        {new Date(o.created).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ·{" "}
        {o.source} {active && `· Kitchen no. ${pad(o.ticket)}`}
      </p>
      <Lines order={o} />
      <div className="row justify-between">
        <b>{o.method} · Paid</b>
        <Price value={o.total} />
      </div>
      {cashier && active && (
        <button className="primary" disabled={busy} onClick={() => advance()}>
          {o.stage === "Paid" ? "Told kitchen · Start prep" : "Mark ready"}
          <ArrowRight size={16} />
        </button>
      )}
      {cashier && o.source === "Counter" && (
        <button className="secondary" onClick={() => setReceipt(o.id)}>
          <Printer size={17} />
          View counter slip
        </button>
      )}
      {role === "Waiter" && o.stage === "Ready" && (
        <button className="primary" onClick={() => setVerify(true)}>
          <TicketCheck size={19} />
          Verify & serve
        </button>
      )}
      {!verify && error && <p className="alert">{error}</p>}
      {verify && (
        <Modal
          title={`Table ${pad(o.table)} · #${o.id}`}
          close={() => {
            setVerify(false);
            setError("");
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              advance(String(new FormData(e.currentTarget).get("code")));
            }}
          >
            <p className="muted">
              Match the order number and enter the customer’s four-digit bono code. Confirm only
              when handing over the food.
            </p>
            {demo && Number(o.id) <= 1041 && (
              <p className="notice">Sample order · Test code 1234</p>
            )}
            <label>
              Bono code
              <input
                required
                name="code"
                pattern="[0-9]{4}"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
              />
            </label>
            {error && <p className="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              Redeem bono & mark served
            </button>
          </form>
        </Modal>
      )}
    </article>
  );
}
type QueueTab = Stage | "All" | "Active";
function matches(o: Order, filter: QueueTab) {
  return (
    filter === "All" ||
    (filter === "Active" ? ["Paid", "Preparing"].includes(o.stage) : o.stage === filter)
  );
}
function Queue({ tab }: { tab: QueueTab }) {
  const { orders } = useStore();
  const [query, setQuery] = useState("");
  const list = orders.filter(
    (o) =>
      matches(o, tab) &&
      [o.id, pad(o.table)].some((s) => s.includes(query.trim().replace(/^#/, ""))),
  );
  return (
    <>
      <div className="row justify-between wrap-buttons">
        <h3>Orders</h3>
        <label className="search row">
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Order or table number"
          />
        </label>
      </div>
      <div className="mb-5" />
      <div className="order-grid">
        {list.map((o) => (
          <Ticket key={o.id} order={o} />
        ))}
      </div>
      {!list.length && (
        <div className="empty">
          <ClipboardList />
          <h3>No matching orders</h3>
        </div>
      )}
    </>
  );
}
const photoTypes = ["image/jpeg", "image/png", "image/webp"];

async function preparePhoto(file: File) {
  if (!photoTypes.includes(file.type)) throw new Error("Choose a JPEG, PNG or WebP photo.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Choose a photo smaller than 10 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo couldn’t be opened. Try another image.");
  });
  try {
    // Bound the image size and omit device metadata from the menu record.
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Couldn’t prepare this photo. Try a smaller image.");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    bitmap.close();
  }
}

function EditDish({ item, close }: { item?: MenuItem; close: () => void }) {
  const { update } = useStore();
  const [dish, set] = useState<MenuItem>(
    item ?? {
      name: "",
      am: "",
      description: "",
      detailAm: "",
      prices: { Staff: null, Student: null },
      category: "Traditional",
      available: true,
      popular: false,
      fasting: false,
      id: 0,
      image: photos[0],
    },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const original = item?.image ?? photos[0];
  const devicePhoto = dish.image.startsWith("data:image/");

  function selectPhoto(image: string) {
    setPhotoError("");
    set((current) => ({ ...current, image }));
  }
  async function chooseFile(file: File) {
    setPreparing(true);
    setPhotoError("");
    try {
      selectPhoto(await preparePhoto(file));
    } catch (e) {
      setPhotoError((e as Error).message);
    } finally {
      setPreparing(false);
    }
  }
  async function save() {
    if (busy || preparing) return;
    setBusy(true);
    try {
      update(
        await api.save({
          ...dish,
          am: dish.am || dish.name,
          detailAm: dish.detailAm || dish.description,
        }),
      );
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={item ? "Edit dish" : "Add dish"} close={close}>
      <form
        className="dish-form stack"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <fieldset disabled={busy || preparing} className="min-w-0">
          <legend className="mb-2 font-bold">Menu photo</legend>
          <div className="photo-picker flex items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-3">
            <img
              className="size-20 shrink-0 rounded-xl object-cover"
              src={dish.image}
              alt="Menu photo preview"
            />
            <div className="min-w-0">
              <input
                hidden
                ref={fileInput}
                type="file"
                aria-label="Choose a dish photo from your device"
                accept={photoTypes.join(",")}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void chooseFile(file);
                }}
              />
              <button
                type="button"
                className="secondary"
                onClick={() => fileInput.current?.click()}
              >
                <ImageUp size={18} />
                {preparing ? "Preparing…" : devicePhoto ? "Replace photo" : "Choose from device"}
              </button>
              <p className="muted text-xs mt-2">JPEG, PNG or WebP · Up to 10 MB</p>
              {dish.image !== original && (
                <button
                  type="button"
                  className="text-link text-sm mt-1"
                  onClick={() => selectPhoto(original)}
                >
                  {item ? "Restore original photo" : "Reset photo"}
                </button>
              )}
            </div>
          </div>
          {photoError && (
            <p role="alert" className="alert mt-2">
              {photoError}
            </p>
          )}
        </fieldset>
        <div className="dish-fields grid grid-cols-2 gap-3">
          {(["name", "am", "description", "detailAm"] as const).map((key, i) => (
            <label key={key} className="dish-text-field">
              {["Name", "Name · አማርኛ", "Description", "Details · አማርኛ"][i]}
              {i < 2 ? (
                <input
                  required={i % 2 === 0}
                  maxLength={50}
                  value={dish[key]}
                  onChange={(e) => set({ ...dish, [key]: e.target.value })}
                />
              ) : (
                <textarea
                  required={key === "description"}
                  maxLength={180}
                  rows={3}
                  value={dish[key]}
                  onChange={(e) => set({ ...dish, [key]: e.target.value })}
                />
              )}
            </label>
          ))}
          {audiences.map((a) => (
            <label key={a}>
              {a} price (ETB)
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="100000"
                placeholder="Not offered"
                required={!dish.prices.Staff && !dish.prices.Student}
                value={dish.prices[a] ?? ""}
                onChange={(e) =>
                  set({
                    ...dish,
                    prices: { ...dish.prices, [a]: e.target.value ? Number(e.target.value) : null },
                  })
                }
              />
            </label>
          ))}
          <p className="col-span-2 muted text-sm">
            Leave a price blank to exclude this dish from that menu.
          </p>
          <label className="col-span-2">
            Category
            <select
              value={dish.category}
              onChange={(e) => set({ ...dish, category: e.target.value as MenuItem["category"] })}
            >
              {categories
                .filter((c) => c !== "All Items" && c !== "Fasting")
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
          </label>
        </div>
        <div className="row justify-between wrap-buttons">
          {(["available", "fasting", "popular"] as const).map((k) => (
            <label key={k} className="row capitalize">
              <input
                type="checkbox"
                checked={dish[k]}
                onChange={() => set({ ...dish, [k]: !dish[k] })}
              />
              {k}
            </label>
          ))}
        </div>
        <b>Or choose from the gallery</b>
        <div className="grid grid-cols-4 min-[360px]:grid-cols-5 min-[450px]:grid-cols-6 gap-2 max-h-48 overflow-auto p-1">
          {photos.map((src, i) => (
            <button
              type="button"
              key={src}
              className={
                "rounded-lg overflow-hidden " + (src === dish.image ? "ring-3 ring-orange-600" : "")
              }
              disabled={preparing || busy}
              onClick={() => selectPhoto(src)}
            >
              <img alt={`Photo ${i + 1}`} src={src} />
            </button>
          ))}
        </div>
        <label>
          Or use a photo URL
          <input
            type="url"
            placeholder="https://…"
            pattern="https://.+"
            disabled={preparing || busy}
            value={devicePhoto || photos.includes(dish.image) ? "" : dish.image}
            onChange={(e) => selectPhoto(e.target.value || photos[0])}
          />
        </label>
        {error && <p className="alert">{error}</p>}
        <div className="editor-actions">
          <button className="primary w-full" disabled={busy || preparing}>
            Save dish
          </button>
        </div>
      </form>
    </Modal>
  );
}
function Catalog({ owner }: { owner: boolean }) {
  const { menu, update, basket, setDrawer, report, open } = useStore();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const [filter, setFilter] = useState("All menus");
  const [board, setBoard] = useState<"Staff" | "Student" | null>(null);
  const { counts, change, items, count, menu: counter, audience } = basket(true);
  const list = (owner ? menu : counter).filter(
    (d) =>
      (owner || d.available) &&
      (filter === "All menus" ||
        (filter === "Staff" ? d.prices.Staff !== null : d.prices.Student !== null)) &&
      (d.name + " " + d.am).toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <>
      <div className="catalog-toolbar row justify-between mb-5 wrap-buttons">
        <label className="search row">
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dishes..."
          />
        </label>
        {owner ? (
          <select
            className="catalog-scope"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter by menu"
          >
            {["All menus", ...audiences].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        ) : (
          <MenuSwitch counter />
        )}
        {owner && (
          <div className="catalog-tools row wrap-buttons">
            <button
              className="secondary"
              onClick={() => setBoard(filter === "Student" ? "Student" : "Staff")}
            >
              <BookOpen size={17} />
              Original boards
            </button>
            <button
              className="secondary"
              onClick={() => api.availability(!open).then(update).catch(report)}
            >
              {open ? "Pause orders" : "Resume orders"}
            </button>
            <button className="primary" onClick={() => setEditing("new")}>
              <Plus size={19} />
              Add dish
            </button>
          </div>
        )}
      </div>
      {!list.length && <p className="muted">No matching dishes</p>}
      <div className="order-grid">
        {list.map((d) => (
          <div key={d.id} className="panel row line-item catalog-item">
            <img loading="lazy" src={d.image} alt="" />
            <div className="flex-1 min-w-0">
              <b lang="am">{d.am}</b>
              {d.name !== d.am && (
                <p className="muted" lang="en">
                  {d.name}
                </p>
              )}
              {owner ? (
                <div className="price-pair">
                  {audiences.map(
                    (a) =>
                      d.prices[a] !== null && (
                        <span key={a}>
                          {a} · {d.prices[a]} ETB
                        </span>
                      ),
                  )}
                </div>
              ) : (
                <b className="accent">{d.prices[audience]} ETB</b>
              )}
            </div>
            {owner ? (
              <>
                <div className="row catalog-actions">
                  <button
                    className={"status " + (d.available ? "Ready" : "")}
                    onClick={() =>
                      api
                        .save({ ...d, available: !d.available })
                        .then(update)
                        .catch(report)
                    }
                  >
                    {d.available ? "Available" : "Hidden"}
                  </button>
                  <button
                    aria-label={`Edit ${d.name}`}
                    className="round"
                    onClick={() => setEditing(d)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="round accent"
                    aria-label={`Delete ${d.name}`}
                    onClick={() => setDeleting(d)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </>
            ) : (
              <Stepper label={d.name} qty={counts[d.id]} change={(n) => change(d.id, n)} />
            )}
          </div>
        ))}
      </div>
      {!owner && count > 0 && (
        <button className="primary counter-cart" onClick={() => setDrawer("counter")}>
          <ShoppingBag size={18} />
          Review {count} · {total(items)} ETB
        </button>
      )}
      {board && (
        <Modal title="Original price boards" close={() => setBoard(null)}>
          <div className="row mb-4">
            {audiences.map((a) => (
              <button
                key={a}
                className={a === board ? "primary" : "secondary"}
                onClick={() => setBoard(a)}
              >
                {a}
              </button>
            ))}
          </div>
          <p className="muted mb-3 text-sm">Printed reference only. Open the image to zoom in.</p>
          <a href={`/images/${board.toLowerCase()}-board.webp`} target="_blank" rel="noreferrer">
            <img
              src={`/images/${board.toLowerCase()}-board.webp`}
              alt={`${board} cafeteria price board`}
              className="rounded-xl w-full"
            />
          </a>
        </Modal>
      )}
      {deleting && (
        <Modal title="Delete menu item?" close={() => setDeleting(null)}>
          <p className="muted mb-5">
            Remove {deleting.name} from all menus and current carts? Paid receipts stay unchanged.
          </p>
          <div className="row">
            <button className="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={async () => {
                try {
                  update(await api.deleteDish(deleting.id));
                } catch (e) {
                  report(e);
                } finally {
                  setDeleting(null);
                }
              }}
            >
              <Trash2 size={16} />
              Delete item
            </button>
          </div>
        </Modal>
      )}
      {editing && (
        <EditDish item={editing === "new" ? undefined : editing} close={() => setEditing(null)} />
      )}
    </>
  );
}
function TableCodes() {
  const { tables, update } = useStore();
  const [selected, select] = useState(tables[0]);
  const table = tables.includes(selected) ? selected : tables[0];
  const [action, setAction] = useState<"Add" | "Renumber" | "Delete" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const url = new URL(`/?table=${table}`, window.location.origin).href;
  const close = () => {
    setError("");
    setAction(null);
  };
  async function save(number: number) {
    setBusy(true);
    try {
      const data = await api.editTable(
        action === "Add" ? null : table,
        action === "Delete" ? null : number,
      );
      update(data);
      select(action === "Delete" ? data.tables[0] : number);
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="table-manager">
      <div className="panel stack">
        <div className="row justify-between wrap-buttons">
          <h3>Tables · {tables.length}</h3>
          <button className="primary" onClick={() => setAction("Add")}>
            <Plus size={18} />
            Add table
          </button>
        </div>
        <div className="table-numbers">
          {tables.map((n) => (
            <button
              aria-pressed={table === n}
              key={n}
              className={table === n ? "primary" : "secondary"}
              onClick={() => select(n)}
            >
              {pad(n)}
            </button>
          ))}
        </div>
      </div>
      <div className="panel stack">
        <div className="stack text-center print-content">
          <img className="size-16 mx-auto" alt="MWU BCE" src="/images/mwu-bce.webp" />
          <h3>MWU BCE Restaurant</h3>
          <h2>Table {pad(table)}</h2>
          <QRCodeSVG className="mx-auto max-w-full" value={url} size={210} marginSize={3} />
          <p>Scan to view the menu and order</p>
        </div>
        <Link to={`/?table=${table}`} className="text-link text-center">
          Open table menu
        </Link>
        <button className="primary" onClick={() => window.print()}>
          <Printer size={18} />
          Print QR code
        </button>
        <div className="row justify-center wrap-buttons">
          <button className="secondary" onClick={() => setAction("Renumber")}>
            <Pencil size={15} />
            Renumber
          </button>
          <button className="secondary accent" onClick={() => setAction("Delete")}>
            <Trash2 size={16} />
            Delete
          </button>
        </div>
      </div>
      {action && (
        <Modal title={`${action} table ${action === "Add" ? "" : pad(table)}`} close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              save(Number(new FormData(e.currentTarget).get("number")));
            }}
          >
            {action !== "Add" && (
              <p className="muted">
                The existing QR code will stop working. Remove the old sign from the table first.
                Historical receipts will not change.
              </p>
            )}
            {action !== "Delete" && (
              <label>
                New table number
                <input required type="number" name="number" min="1" max="999" />
              </label>
            )}
            {error && (
              <p role="alert" className="alert">
                {error}
              </p>
            )}
            <div className="row">
              <button type="button" className="secondary" onClick={close}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                {action} table
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
const day = (time: number) =>
  new Date(time).toLocaleDateString("sv-SE", { timeZone: "Africa/Addis_Ababa" });
function Stats({ orders }: { orders: Order[] }) {
  const sum = (filter?: string) =>
    orders.reduce((n, o) => (!filter || o.method === filter ? n + o.total : n), 0);
  return (
    <div className="metrics">
      {[
        ["Paid orders", orders.length],
        ["Sales (ETB)", sum()],
        ["Star Pay (ETB)", sum("Star Pay")],
        ["Cash (ETB)", sum("Cash")],
      ].map(([title, value]) => (
        <div className="panel" key={title}>
          <p className="muted">{title}</p>
          <h2>{value.toLocaleString()}</h2>
        </div>
      ))}
    </div>
  );
}
function Reports() {
  const { orders } = useStore();
  const [date, setDate] = useState(day(Date.now()));
  const list = orders.filter((o) => day(o.created) === date);
  const rows = [
    ["Order", "Table", "Menu", "Source", "Payment", "Paid ETB", "Status", "Bono"],
    ...list.map((o) => [
      o.id,
      pad(o.table),
      o.audience,
      o.source,
      o.method,
      String(o.total),
      o.stage,
      o.stage === "Served" ? "Redeemed" : "Open",
    ]),
  ];
  function exportCSV() {
    const blob = new Blob(
      [
        rows
          .map((row) =>
            row
              .map((cell) => '"' + cell.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"')
              .join(","),
          )
          .join("\r\n"),
      ],
      { type: "text/csv" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `MWU-BCE-${date}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="report stack">
      <div className="row wrap-buttons no-print">
        <input
          aria-label="Report date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <button className="secondary" onClick={exportCSV}>
          <Download size={17} />
          CSV
        </button>
        <button className="primary" onClick={() => window.print()}>
          <Printer size={17} />
          Print
        </button>
      </div>
      <div className="print-content">
        <h3 className="mb-4">MWU BCE · Sales report · {date}</h3>
        <Stats orders={list} />
        <div className="report-list panel overflow-auto">
          <table>
            <thead>
              <tr>
                {rows[0].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, j) => (
                    <td data-label={rows[0][j]} key={j}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <p>No orders for this date.</p>}
        </div>
        <p className="muted mt-5">
          {demo ? "Demo · " : ""}Internal reconciliation only. Match these totals against payment
          settlements, cash and official receipts.
        </p>
      </div>
    </div>
  );
}
const queueLabels: Record<QueueTab, string> = {
  All: "All orders",
  Active: "Active orders",
  Paid: "New orders",
  Preparing: "Preparing",
  Ready: "Ready to serve",
  Served: "Served",
};
const queueIcons: Record<QueueTab, LucideIcon> = {
  All: ClipboardList,
  Active: Clock3,
  Paid: ShoppingBag,
  Preparing: ChefHat,
  Ready: Utensils,
  Served: CheckCheck,
};
const management = {
  Menu: BookOpen,
  Reports: ChartNoAxesCombined,
  "Tables & QR": QrCode,
  "Counter order": ShoppingCart,
};
type Page = QueueTab | keyof typeof management;
export default function Staff() {
  const { role, orders, report, update, setAm } = useStore();
  const [view, setView] = useState<Page | null>(null);
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!expanded) return;
    dismiss.current?.focus();
    const wide = window.matchMedia("(min-width: 960px)");
    const reset = () => {
      if (wide.matches) setExpanded(false);
    };
    wide.addEventListener("change", reset);
    return () => {
      wide.removeEventListener("change", reset);
      toggle.current?.focus({ preventScroll: true });
    };
  }, [expanded]);
  const queue: QueueTab[] =
    role === "Waiter"
      ? ["Ready", "Preparing", "Served"]
      : role === "Cashier"
        ? ["Active", ...stages, "All"]
        : ["All", ...stages];
  const pages: (keyof typeof management)[] =
    role === "Owner"
      ? ["Menu", "Reports", "Tables & QR"]
      : role === "Cashier"
        ? ["Counter order"]
        : [];
  const active: Page = view && [...queue, ...pages].includes(view) ? view : queue[0];
  const go = (page: Page) => {
    setView(page);
    setExpanded(false);
    window.scrollTo(0, 0);
  };
  async function logout() {
    try {
      update(await api.logout(true));
      setView(null);
      setExpanded(false);
      setAm(false);
    } catch (e) {
      report(e);
    }
  }
  if (!role)
    return (
      <div className="wrap pt-6">
        <Brand />
        <Account staff />
      </div>
    );
  return (
    <div
      className={"staff workspace " + (expanded ? "expanded" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") setExpanded(false);
      }}
    >
      {expanded && (
        <button
          className="sidebar-overlay"
          tabIndex={-1}
          onClick={() => setExpanded(false)}
          aria-label="Close navigation"
        />
      )}
      <aside
        id="staff-sidebar"
        className="dashboard-sidebar no-print"
        aria-label={`${role} navigation`}
      >
        <div className="row justify-between">
          <Brand />
          <button
            ref={dismiss}
            aria-label="Close sidebar"
            className="mobile-nav round"
            onClick={() => setExpanded(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="workspace-label">{role} dashboard</div>
        <div className="sidebar-group">
          <h4>Orders</h4>
          {queue.map((page) => {
            const Icon = queueIcons[page];
            return (
              <button
                key={page}
                aria-current={active === page ? "page" : undefined}
                onClick={() => go(page)}
              >
                <Icon size={19} />
                {queueLabels[page]}
                <small>{orders.filter((o) => matches(o, page)).length}</small>
              </button>
            );
          })}
        </div>
        {pages.length > 0 && (
          <div className="sidebar-group">
            <h4>{role === "Owner" ? "Management" : "Sales"}</h4>
            {pages.map((page) => {
              const Icon = management[page];
              return (
                <button
                  key={page}
                  aria-current={active === page ? "page" : undefined}
                  onClick={() => go(page)}
                >
                  <Icon size={19} />
                  {page}
                </button>
              );
            })}
          </div>
        )}
        <div className="sidebar-group sidebar-bottom">
          <Link to="/">
            <Utensils size={18} />
            Customer menu
          </Link>
          <button onClick={logout}>
            <LogOut size={18} />
            {demo ? "Switch role" : "Log out"}
          </button>
        </div>
      </aside>
      <div className="dashboard-body" inert={expanded}>
        <div className="dashboard-title row justify-between">
          <div className="row">
            <button
              ref={toggle}
              className="round mobile-nav"
              aria-expanded={expanded}
              aria-controls="staff-sidebar"
              aria-label="Open sidebar"
              onClick={() => setExpanded(true)}
            >
              <PanelLeft size={19} />
            </button>
            <div>
              <p className="muted text-sm mb-1">{role} dashboard</p>
              <h2>{active in queueLabels ? queueLabels[active as QueueTab] : active}</h2>
            </div>
          </div>
          {demo && <span className="status">Demo</span>}
        </div>
        {active === "All" && role === "Owner" && (
          <>
            <h3 className="mb-4">Today</h3>
            <Stats orders={orders.filter((o) => day(o.created) === day(Date.now()))} />
          </>
        )}
        {active in queueLabels && <Queue key={active} tab={active as QueueTab} />}
        {active === "Reports" && <Reports />}
        {active === "Tables & QR" && <TableCodes />}
        {(active === "Menu" || active === "Counter order") && <Catalog owner={role === "Owner"} />}
      </div>
    </div>
  );
}
