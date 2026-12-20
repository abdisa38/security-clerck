import { useState, useRef, useEffect, type ReactNode } from "react";
import { Link } from "react-router";
import {
  BriefcaseBusiness,
  GraduationCap,
  X,
  Plus,
  Minus,
  Heart,
  Check,
  MapPin,
} from "lucide-react";
import { useStore } from "./store";
import { audiences, pad, type Audience } from "./menuData";

export default function Brand() {
  return (
    <Link to="/" className="brand">
      <img src="/images/mwu-bce.webp" alt="MWU Business & Consultancy Enterprise" />
      <strong>
        MWU <b>BCE</b>
      </strong>
    </Link>
  );
}
export function MenuSwitch({ counter = false }: { counter?: boolean }) {
  const { basket, t } = useStore();
  const { audience, switchMenu, count } = basket(counter);
  const [next, setNext] = useState<Audience | null>(null);
  return (
    <div className="menu-switch" role="group" aria-label={t("Menu prices", "የምግብ ዋጋ")}>
      {audiences.map((group) => {
        const Icon = group === "Staff" ? BriefcaseBusiness : GraduationCap;
        return (
          <button
            key={group}
            aria-pressed={group === audience}
            onClick={() => {
              if (group !== audience) count ? setNext(group) : switchMenu(group);
            }}
          >
            <Icon size={17} />
            {group === "Staff" ? t("Staff", "ሰራተኞች") : t("Student", "ተማሪዎች")}
          </button>
        );
      })}
      {next && (
        <Modal title={t("Switch menu?", "ዝርዝር ይቀየር?")} close={() => setNext(null)}>
          <p className="muted mb-5">
            {t(
              "Dishes and prices differ between menus. Switching will clear this cart.",
              "የምግብ ዓይነትና ዋጋ ስለሚለያይ ዝርዝሩን ሲቀይሩ ቅርጫትዎ ባዶ ይሆናል።",
            )}
          </p>
          <div className="row wrap-buttons">
            <button className="secondary" onClick={() => setNext(null)}>
              {t("Cancel", "ይቅር")}
            </button>
            <button
              className="primary"
              onClick={() => {
                switchMenu(next);
                setNext(null);
              }}
            >
              {t("Clear cart & switch", "አጽዳና ቀይር")}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function Modal({
  children,
  title,
  close,
  side = false,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      className={side ? "side" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal-body">
        <div className="modal-heading row justify-between mb-3">
          <h2>{title}</h2>
          <button className="round" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Price({ value }: { value: number }) {
  const { t } = useStore();
  return (
    <span className="price">
      {value.toLocaleString("en-US")} <small>{t("ETB", "ብር")}</small>
    </span>
  );
}
export function Favorite({ id }: { id: number }) {
  const { favorites, toggle, t } = useStore();
  const yes = favorites.includes(id);
  return (
    <button
      className={"love " + (yes ? "liked" : "")}
      onClick={() => toggle(id)}
      aria-pressed={yes}
      aria-label={t("Favorite", "ተወዳጅ")}
    >
      <Heart size={21} fill={yes ? "currentColor" : "none"} />
    </button>
  );
}
export function Stepper({
  qty,
  change,
  label,
}: {
  qty: number;
  change: (delta: number) => void;
  label: string;
}) {
  return qty ? (
    <div className="stepper">
      <button aria-label={`− ${label}`} onClick={() => change(-1)}>
        <Minus size={17} />
      </button>
      <b>{qty}</b>
      <button aria-label={`+ ${label}`} disabled={qty >= 99} onClick={() => change(1)}>
        <Plus size={17} />
      </button>
    </div>
  ) : (
    <button className="add" aria-label={`+ ${label}`} onClick={() => change(1)}>
      <Plus size={22} strokeWidth={2.3} />
    </button>
  );
}
export function TableSelect() {
  const { basket, setChooseTable, t, tables } = useStore();
  const { table, setTable } = basket();
  return (
    <Modal title={t("Choose your table", "ጠረጴዛ ይምረጡ")} close={() => setChooseTable(false)}>
      <p className="muted mb-5">
        {t(
          "Use the number on your table. Everyone can order separately, even at the same table.",
          "በጠረጴዛዎ ላይ ያለውን ቁጥር ይምረጡ። በአንድ ጠረጴዛ ላይ በተናጠል ማዘዝ ይችላሉ።",
        )}
      </p>
      <div className="table-picker">
        {tables.map((n) => (
          <button
            key={n}
            className={n === table ? "primary" : "secondary"}
            onClick={() => {
              setTable(n);
              setChooseTable(false);
            }}
          >
            {n === table ? <Check size={15} /> : <MapPin size={15} />}
            {pad(n)}
          </button>
        ))}
      </div>
    </Modal>
  );
}
