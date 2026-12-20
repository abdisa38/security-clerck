import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router";
import {
  ArrowRight,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  ChevronDown,
  ArrowLeft,
  LoaderCircle,
} from "lucide-react";
import { api, demo, total, type Payment, type Method } from "./api";
import { isDrink, pad } from "./menuData";
import { useStore } from "./store";
import { Modal, Price, Stepper } from "./ui";

export const phonePattern = "(0|\\+251)[79][0-9]{8}";
export default function Checkout({ staff }: { staff: boolean }) {
  const { basket, setDrawer, setChooseTable, t, tables, name, refresh, setReceipt, open } =
    useStore();
  const { menu, audience, items, change, clear, table, setTable, note, setNote } = basket(staff);
  const [method, setMethod] = useState<Method>(staff ? "Cash" : "Star Pay");
  const [pay, setPay] = useState(false);
  const [phone, setPhone] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef("");
  const navigate = useNavigate();
  const sum = total(items);
  const blocked = !open || items.some((l) => !l.dish.available);
  const close = () => {
    if (!busy && !pending) setDrawer(null);
  };
  const suggest =
    items.some((l) => !isDrink(l.dish)) && !items.some((l) => isDrink(l.dish))
      ? menu
          .filter((d) => d.available && isDrink(d))
          .sort((a, b) => Number([31, 40, 41].includes(b.id)) - Number([31, 40, 41].includes(a.id)))
          .slice(0, 3)
      : [];
  function result(payment: Payment) {
    if (payment.status === "pending") {
      setPending(payment.id);
      return;
    }
    setPending("");
    key.current = "";
    if (payment.status === "failed") {
      setError(t("Payment declined. No order was placed. Try again.", "ክፍያው አልተሳካም። እንደገና ይሞክሩ።"));
      return;
    }
    clear();
    setDrawer(null);
    refresh();
    if (!staff) navigate("/orders");
    setReceipt(payment.orderId || "");
  }
  useEffect(() => {
    if (!pending || demo) return;
    let stopped = false;
    async function check() {
      try {
        const payment = await api.payment(pending);
        if (!stopped) {
          setError("");
          result(payment);
        }
      } catch {
        if (!stopped) setError("Checking payment status. Please stay on this screen.");
      }
      if (!stopped) timer = window.setTimeout(check, 2500);
    }
    let timer = window.setTimeout(check, 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pending]);
  async function start() {
    if (busy || blocked || !items.length) return;
    setError("");
    setBusy(true);
    try {
      key.current ||= crypto.randomUUID();
      result(
        await api.checkout({
          items: items.map((l) => ({ id: l.dish.id, quantity: l.quantity })),
          table,
          audience,
          note,
          expectedTotal: sum,
          source: staff ? "Counter" : "QR",
          phone: method === "Cash" ? "" : phone,
          method,
          requestId: key.current,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function simulate(ok: boolean) {
    setBusy(true);
    try {
      api.simulate(pending, ok);
      result(await api.payment(pending));
    } catch (e) {
      setPending("");
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal side close={close} title={pay ? t("Payment", "ክፍያ") : t("Your cart", "ቅርጫት")}>
      <p className="text-sm font-semibold accent mb-4">
        {audience === "Staff" ? t("Staff menu", "የሰራተኞች ምግብ") : t("Student menu", "የተማሪዎች ምግብ")}
      </p>
      {!items.length ? (
        <div className="empty">
          <ShoppingBag />
          <h3>{t("Your cart is empty", "ቅርጫትዎ ባዶ ነው")}</h3>
          <button
            className="primary"
            onClick={() => {
              close();
              if (!staff) navigate("/");
            }}
          >
            {t("Browse menu", "ምግቦችን ይመልከቱ")}
          </button>
        </div>
      ) : pending ? (
        <div className="stack mt-8 text-center">
          <Smartphone className="accent mx-auto" size={48} />
          <h3>{t("Approve on your phone", "በስልክዎ ያረጋግጡ")}</h3>
          <p className="muted">Star Pay · {phone}</p>
          <Price value={sum} />
          <p>
            {t(
              "Confirm only in the official payment prompt. Never share your PIN.",
              "ክፍያውን በስልክዎ ብቻ ያረጋግጡ። ሚስጥር ቁጥርዎን አያጋሩ።",
            )}
          </p>
          {demo ? (
            <>
              <p className="notice">
                {t(
                  "Demo only. No notification or charge will be made.",
                  "ለሙከራ ብቻ። ምንም ክፍያ አይፈጸምም።",
                )}
              </p>
              <button className="primary" disabled={busy} onClick={() => simulate(true)}>
                {t("Simulate approval", "ክፍያ አረጋግጥ (ሙከራ)")}
              </button>
              <button disabled={busy} onClick={() => simulate(false)}>
                {t("Simulate decline", "ክፍያ አትቀበል (ሙከራ)")}
              </button>
            </>
          ) : (
            <LoaderCircle className="animate-spin mx-auto" />
          )}
        </div>
      ) : pay ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <button
            type="button"
            className="row text-link"
            disabled={busy}
            onClick={() => {
              setPay(false);
              setError("");
              key.current = "";
            }}
          >
            <ArrowLeft size={17} />
            {t("Review cart", "ቅርጫት ይመልከቱ")}
          </button>
          <div className="row justify-between">
            <h3>
              {t("Table", "ጠረጴዛ")} {pad(table)}
            </h3>
            <Price value={sum} />
          </div>
          {staff && (
            <div className="row">
              {(["Cash", "Star Pay"] as const).map((m) => (
                <button
                  type="button"
                  className={method === m ? "primary" : "secondary"}
                  key={m}
                  onClick={() => {
                    setMethod(m);
                    key.current = "";
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
          {method === "Star Pay" ? (
            <>
              <h3 className="row">
                <Smartphone size={20} /> Star Pay
              </h3>
              <p className="muted">
                {t(
                  "Enter a mobile number to request payment via telebirr, CBE or another supported wallet.",
                  "በቴሌብር፣ በሲቢኢ ወይም በሌላ አገልግሎት ለመክፈል ስልክ ቁጥር ያስገቡ።",
                )}
              </p>
              <label>
                {t("Mobile number", "ስልክ ቁጥር")}
                <input
                  type="tel"
                  required
                  pattern={phonePattern}
                  placeholder="09XXXXXXXX"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\s/g, ""));
                    key.current = "";
                  }}
                />
              </label>
            </>
          ) : (
            <label className="row">
              <input required type="checkbox" />I received {sum} ETB in cash.
            </label>
          )}
          {demo && (
            <p className="notice">
              {t("Demo only. No real payment.", "ለሙከራ ብቻ።")}
              {method === "Star Pay" && (
                <button
                  type="button"
                  className="text-link ml-1"
                  onClick={() => setPhone("0900000000")}
                >
                  {t("Use test number", "የሙከራ ቁጥር ይጠቀሙ")}
                </button>
              )}
            </p>
          )}
          <button disabled={busy || blocked} className="primary">
            <ShieldCheck size={19} />
            {method === "Cash" ? "Confirm cash & place order" : t("Request payment", "ክፍያ ይጠይቁ")}
          </button>
        </form>
      ) : (
        <>
          <div className="stack">
            {staff ? (
              <label>
                Table
                <select value={table} onChange={(e) => setTable(Number(e.target.value))}>
                  {tables.map((n) => (
                    <option key={n} value={n}>
                      {pad(n)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <button className="row text-link" onClick={() => setChooseTable(true)}>
                <MapPin size={18} />
                {table
                  ? `${t("Table", "ጠረጴዛ")} ${pad(table)}`
                  : t("Choose your table", "ጠረጴዛ ይምረጡ")}
                <ChevronDown size={17} />
              </button>
            )}
            {items.map(({ dish: d, quantity }) => (
              <div className="line-item row" key={d.id}>
                <img src={d.image} alt="" />
                <div className="flex-1">
                  <strong>{name(d)}</strong>
                  <p className="muted">
                    {d.available
                      ? `${d.price * quantity} ${t("ETB", "ብር")}`
                      : t("Unavailable · remove", "የለም")}
                  </p>
                </div>
                <Stepper qty={quantity} change={(n) => change(d.id, n)} label={name(d)} />
              </div>
            ))}
            <label>
              {t("Order notes (optional)", "ማስታወሻ (አማራጭ)")}
              <input
                placeholder={t("e.g. No onions", "ለምሳሌ፦ ያለ ሽንኩርት")}
                value={note}
                maxLength={180}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {suggest.length > 0 && (
              <div>
                <h3 className="mb-3">{t("Add a drink?", "መጠጥ ይጨምሩ?")}</h3>
                <div className="grid grid-cols-3 gap-2">
                  {suggest.map((d) => (
                    <button key={d.id} className="suggest" onClick={() => change(d.id, 1)}>
                      <img src={d.image} alt="" />
                      {name(d)}
                      <b>
                        + {d.price} {t("ETB", "ብር")}
                      </b>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="checkout-summary">
            <div className="row justify-between">
              <strong>{t("Total", "ድምር")}</strong>
              <Price value={sum} />
            </div>
            <button
              className="primary"
              disabled={blocked}
              onClick={() => (table ? setPay(true) : setChooseTable(true))}
            >
              {t("Continue to payment", "ወደ ክፍያ ይሂዱ")}
              <ArrowRight size={18} />
            </button>
          </div>
        </>
      )}
      {!pending && !open && (
        <p className="notice mt-4">{t("New orders are currently paused.", "አዲስ ትዕዛዝ ለጊዜው ቆሟል።")}</p>
      )}
      {error && (
        <p role="alert" className="alert mt-4">
          {error}
        </p>
      )}
    </Modal>
  );
}
