import { Link } from "react-router";
import { Printer, ReceiptText, Check, TicketCheck } from "lucide-react";
import { useStore } from "./store";
import { stages, demo, type Order } from "./api";
import { pad } from "./menuData";
import { Modal, Price } from "./ui";

export function Lines({ order }: { order: Order }) {
  const { name, t } = useStore();
  return (
    <div className="order-lines">
      <small className="muted">
        {order.audience === "Student"
          ? t("Student menu", "የተማሪዎች ምግብ")
          : t("Staff menu", "የሰራተኞች ምግብ")}
      </small>
      {order.items.map((l) => (
        <div key={l.dish.id} className="row justify-between">
          <span>
            {l.quantity} × {name(l.dish)}
          </span>
          <span>
            {l.quantity * l.dish.price} {t("ETB", "ብር")}
          </span>
        </div>
      ))}
      {order.note && <p className="notice mt-2">{order.note}</p>}
    </div>
  );
}
export function Receipt({ order }: { order: Order }) {
  const { setReceipt, t } = useStore();
  return (
    <Modal title={t("Receipt & bono", "ደረሰኝ እና ቦኖ")} close={() => setReceipt("")}>
      <div className="stack print-content">
        <div className="text-center">
          <img src="/images/mwu-bce.webp" className="size-16 mx-auto mb-2" alt="MWU BCE" />
          <h3>MWU BCE Restaurant</h3>
          <p className="muted">{new Date(order.created).toLocaleString()}</p>
        </div>
        <div className="row justify-between">
          <strong>
            {t("Order", "ትዕዛዝ")} #{order.id}
          </strong>
          <b>
            {t("Table", "ጠረጴዛ")} {pad(order.table)}
          </b>
        </div>
        <Lines order={order} />
        <div className="row justify-between">
          <strong>
            {t("Paid", "ተከፍሏል")} · {order.method}
          </strong>
          <Price value={order.total} />
        </div>
        {order.bono && order.stage !== "Served" ? (
          <div className="bono">
            <b>{t("Bono code", "የቦኖ ቁጥር")}</b>
            <h2>{order.bono}</h2>
            <p>
              {t("Show only to the waiter when your food arrives.", "ምግብዎ ሲደርስ ለአስተናጋጁ ብቻ ያሳዩ።")}
            </p>
          </div>
        ) : (
          order.stage === "Served" && (
            <div className="row justify-center success">
              <TicketCheck size={20} />
              {t("Bono redeemed", "ቦኖው ተጠቅሟል")}
            </div>
          )
        )}
        <small className="muted text-center">
          {demo ? "DEMO · " : ""}
          {t("Order slip only · Not a fiscal receipt", "የትዕዛዝ ማስረጃ ብቻ")}
        </small>
      </div>
      <button className="secondary w-full mt-5 no-print" onClick={() => window.print()}>
        <Printer size={18} />
        {t("Print slip", "አትም")}
      </button>
    </Modal>
  );
}
export default function Orders() {
  const { orders, setReceipt, t } = useStore();
  const mine = orders.filter((o) => o.mine);
  return (
    <div className="wrap inner">
      <h2>{t("My Orders", "ትዕዛዞቼ")}</h2>
      {!mine.length && (
        <div className="empty">
          <ReceiptText />
          <h3>{t("No orders yet", "ገና ትዕዛዝ የለም")}</h3>
          <p className="muted">
            {t("Paid orders and receipts will appear here.", "የተከፈሉ ትዕዛዞች እና ደረሰኞች እዚህ ይታያሉ።")}
          </p>
          <Link className="primary" to="/">
            {t("Browse menu", "ምግቦችን ይመልከቱ")}
          </Link>
        </div>
      )}
      <div className="order-grid customer-orders mt-6">
        {mine.map((order) => (
          <section className="panel stack" key={order.id}>
            <div className="row justify-between">
              <h3>
                {t("Order", "ትዕዛዝ")} #{order.id}
              </h3>
              <b>
                {t("Table", "ጠረጴዛ")} {pad(order.table)}
              </b>
            </div>
            <div className="progress">
              {stages.map((stage, i) => (
                <div key={stage} className={i <= stages.indexOf(order.stage) ? "done" : ""}>
                  <span>{i <= stages.indexOf(order.stage) && <Check size={14} />}</span>
                  {t(stage, ["ተከፍሏል", "በዝግጅት ላይ", "ዝግጁ", "ቀርቧል"][i])}
                </div>
              ))}
            </div>
            <Lines order={order} />
            <div className="row justify-between wrap-buttons">
              <Price value={order.total} />
              <button className="secondary" onClick={() => setReceipt(order.id)}>
                <ReceiptText size={17} />
                {t("Receipt & bono", "ደረሰኝ እና ቦኖ")}
              </button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
