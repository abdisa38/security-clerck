import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useEffect, useRef, useState } from "react";
import {
  Utensils,
  ReceiptText,
  Heart,
  Globe,
  ChevronDown,
  Check,
  UserRound,
  ShoppingBag,
  BriefcaseBusiness,
  X,
  LoaderCircle,
} from "lucide-react";
import { Store, useStore, useRestaurant } from "./store";
import Brand, { TableSelect } from "./ui";
import Checkout from "./Checkout";
import { Receipt } from "./Orders";

function Header() {
  const { am, t, setAm, basket, user, setDrawer, orders } = useStore();
  const [open, setOpen] = useState(false);
  const language = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function outside(e: MouseEvent) {
      if (!language.current?.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("click", outside);
    return () => window.removeEventListener("click", outside);
  }, []);
  const { count } = basket();
  return (
    <header>
      <div className="wrap header-in">
        <Brand />
        <nav aria-label={t("Customer navigation", "የደንበኛ ማውጫ")}>
          <NavLink end to="/">
            <Utensils size={18} />
            {t("Menu", "ምግቦች")}
          </NavLink>
          <NavLink to="/orders">
            <ReceiptText size={19} />
            {t("My Orders", "ትዕዛዞቼ")}
            {orders.some((o) => o.mine && o.stage !== "Served") && <i className="dot" />}
          </NavLink>
          <NavLink to="/favorites">
            <Heart size={19} />
            {t("Favorites", "ተወዳጆች")}
          </NavLink>
        </nav>
        <div className="tools row">
          <div
            className="relative"
            ref={language}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
            }}
          >
            <button
              className="row language"
              onClick={() => setOpen(!open)}
              aria-label="Language"
              aria-expanded={open}
            >
              <Globe size={19} />
              {am ? "አማ" : "EN"}
              <ChevronDown size={15} />
            </button>
            {open && (
              <div className="dropdown">
                {["English", "አማርኛ"].map((label, i) => (
                  <button
                    key={label}
                    className="row justify-between w-full"
                    onClick={() => {
                      setAm(!!i);
                      setOpen(false);
                    }}
                  >
                    {label}
                    {am === !!i && <Check size={17} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="divider" />
          <Link
            to={user ? "/account" : "/login"}
            className="row login"
            aria-label={t("Account", "መለያ")}
          >
            <UserRound size={20} />
            <span>{user?.split(" ")[0] || t("Log in", "ግባ")}</span>
          </Link>
          <button
            className="primary cart"
            onClick={() => setDrawer("customer")}
            aria-label={`${t("Cart", "ቅርጫት")} ${count}`}
          >
            <ShoppingBag size={19} />
            <span>{t("Cart", "ቅርጫት")}</span>
            <b key={count}>{count > 99 ? "99+" : count}</b>
          </button>
        </div>
      </div>
    </header>
  );
}
export default function Shell() {
  const store = useRestaurant();
  const {
    ready,
    error,
    report,
    refresh,
    t,
    drawer,
    setDrawer,
    chooseTable,
    receipt,
    orders,
    selectTable,
  } = store;
  const { pathname, search } = useLocation();
  const staff = pathname === "/staff";
  const selected = orders.find((o) => o.id === receipt);
  useEffect(() => {
    window.scrollTo(0, 0);
    setDrawer(null);
    const id = new URLSearchParams(search).get("table");
    if (id !== null) selectTable(Number(id));
  }, [pathname, search, selectTable, setDrawer]);
  return (
    <Store.Provider value={store}>
      {!staff && <Header />}
      {error && (
        <div className="alert row justify-center" role="alert">
          {error}
          <button className="underline" onClick={refresh}>
            Retry
          </button>
          {ready && (
            <button onClick={() => report(new Error(""))}>
              <X size={17} />
            </button>
          )}
        </div>
      )}
      {ready ? (
        <main key={pathname}>
          <Outlet />
        </main>
      ) : (
        <div className="empty">
          <LoaderCircle className="animate-spin" />
        </div>
      )}
      {!staff && (
        <footer className="wrap row justify-between">
          <span>MWU BCE Restaurant</span>
          <a className="underline" href="/photo-credits.html" target="_blank" rel="noreferrer">
            {t("Photo credits", "የምስል ምንጮች")}
          </a>
          <Link to="/staff" className="row">
            <BriefcaseBusiness size={16} />
            {t("Staff portal", "የሰራተኞች መግቢያ")}
          </Link>
        </footer>
      )}
      {drawer && <Checkout staff={drawer === "counter"} />}
      {chooseTable && <TableSelect />}
      {selected && <Receipt order={selected} />}
    </Store.Provider>
  );
}
