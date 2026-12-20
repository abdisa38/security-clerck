import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  MapPin,
  ChevronDown,
  Clock3,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  CookingPot,
  EggFried,
  UtensilsCrossed,
  Sandwich,
  Coffee,
  Leaf,
  CupSoda,
  Flame,
  Heart,
  SearchX,
  X,
  ShoppingBag,
  ArrowUpRight,
  Pause,
  Play,
} from "lucide-react";
import { categories, pad, type Category, type Dish } from "./menuData";
import { useStore } from "./store";
import { Price, Modal, Favorite, Stepper, MenuSwitch } from "./ui";

const icons = [LayoutGrid, CookingPot, EggFried, UtensilsCrossed, Sandwich, Leaf, Coffee, CupSoda];
const labels = ["ሁሉም", "ባህላዊ", "ቁርስ", "ፓስታና ሩዝ", "ቀላል ምግቦች", "የጾም", "ትኩስ መጠጦች", "ቀዝቃዛ መጠጦች"];
const featuredIds = [11, 2, 12, 19];
function Hero({ select, busy }: { select: (id: number) => void; busy: boolean }) {
  const { basket, t, setChooseTable, open, chooseTable, drawer } = useStore();
  const { menu, table } = basket();
  const slides = featuredIds.flatMap((id) => menu.filter((d) => d.id === id && d.available));
  const [position, setPosition] = useState({ current: 0, previous: -1 });
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [focused, setFocused] = useState(false);
  const count = slides.length;
  const index = position.current < count ? position.current : 0;
  const dish = slides[index];
  const moving = count > 1 && !paused && !focused && !busy && !chooseTable && !drawer;
  useEffect(() => {
    if (!moving) return;
    const timer = window.setTimeout(
      () => setPosition({ current: (index + 1) % count, previous: index }),
      5500,
    );
    return () => window.clearTimeout(timer);
  }, [count, index, moving]);

  return (
    <section className="hero" aria-label={t("Featured dishes", "የተመረጡ ምግቦች")}>
      <div className="hero-art" aria-hidden="true">
        {slides.map((item, i) => (
          <img
            key={item.id}
            src={
              item.image === `/images/menu/${item.id}.webp`
                ? `/images/featured/${item.id}.webp`
                : item.image
            }
            alt=""
            className={i === index ? "current" : i === position.previous ? "outgoing" : ""}
          />
        ))}
        {!dish && <img className="current" src="/images/feast.webp" alt="" />}
      </div>
      <h1 className="eyebrow">
        <span />
        {t("MWU BCE Restaurant", "MWU BCE ሬስቶራንት")}
      </h1>
      {dish ? (
        <button
          className="feature-link"
          onClick={() => select(dish.id)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          <span className="feature-copy" key={dish.id}>
            <strong lang="am">{dish.am}</strong>
            <span className="feature-meta row">
              <span lang="en">{dish.name}</span>
              <i className="divider" />
              <b>
                {dish.price} {t("ETB", "ብር")}
              </b>
              <ArrowUpRight size={19} />
            </span>
          </span>
        </button>
      ) : (
        <div className="feature-copy">
          <strong>{t("Madda Walabu University", "መዳ ወላቡ ዩኒቨርሲቲ")}</strong>
        </div>
      )}
      <div className="hero-info row">
        <button className="row" onClick={() => setChooseTable(true)}>
          <MapPin size={18} />
          {t("Table", "ጠረጴዛ")} {table ? pad(table) : "—"}
          <ChevronDown size={16} />
        </button>
        <span className="row">
          <i className={open ? "dot" : "dot bg-orange-400"} />
          {open ? t("Open now", "ክፍት ነው") : t("Orders paused", "ትዕዛዝ ቆሟል")}
        </span>
        {open && (
          <>
            <i className="divider" />
            <span className="row">
              <Clock3 size={17} />
              {t("15–20 min", "15–20 ደቂቃ")}
            </span>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="hero-controls">
          <button
            aria-label={
              paused ? t("Play slideshow", "ማሳያውን አስጀምር") : t("Pause slideshow", "ማሳያውን አቁም")
            }
            onClick={() => setPaused(!paused)}
          >
            {paused ? (
              <Play size={15} fill="currentColor" />
            ) : (
              <Pause size={15} fill="currentColor" />
            )}
          </button>
          {slides.map((item, i) => (
            <button
              key={item.id}
              aria-label={`${item.am} · ${item.name}`}
              aria-pressed={i === index}
              className="hero-dot"
              onClick={() => {
                if (i !== index) setPosition({ current: i, previous: index });
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
function DishCard({ dish, open }: { dish: Dish; open: () => void }) {
  const { name, t, basket } = useStore();
  const { counts, change } = basket();
  return (
    <article className="dish-card">
      <div className="photo">
        <img loading="lazy" src={dish.image} alt={name(dish)} />
        {(dish.popular || dish.fasting) && (
          <span className={"badge " + (dish.popular ? "popular" : "fasting")}>
            {dish.popular ? (
              <>
                <Flame size={14} fill="currentColor" />
                {t("Popular", "ተወዳጅ")}
              </>
            ) : (
              <>
                <Leaf size={14} />
                {t("Fasting", "የጾም")}
              </>
            )}
          </span>
        )}
      </div>
      <div className="dish-info">
        <div className="row justify-between items-start">
          <h3>
            <button className="dish-link" lang="am" onClick={open}>
              {dish.am}
            </button>
          </h3>
          <Favorite id={dish.id} />
        </div>
        {dish.name !== dish.am && (
          <div className="dish-translation" lang="en">
            {dish.name}
          </div>
        )}
        <p>{t(dish.description, dish.detailAm)}</p>
        <div className="dish-actions row justify-between">
          <Price value={dish.price} />
          <Stepper label={name(dish)} qty={counts[dish.id]} change={(n) => change(dish.id, n)} />
        </div>
      </div>
    </article>
  );
}
function Details({ dish, close }: { dish: Dish; close: () => void }) {
  const { name, t, basket, setDrawer } = useStore();
  const { counts, change } = basket();
  const qty = counts[dish.id] || 0;
  return (
    <Modal title={dish.am} close={close}>
      {dish.name !== dish.am && (
        <p className="dish-translation -mt-3 mb-4" lang="en">
          {dish.name}
        </p>
      )}
      <img className="detail-photo" src={dish.image} alt={name(dish)} />
      <div className="row justify-between my-4">
        <Price value={dish.price} />
        <Favorite id={dish.id} />
      </div>
      <p className="muted mb-6">{t(dish.description, dish.detailAm)}</p>
      <div className="row wrap-buttons">
        {qty > 0 && <Stepper label={name(dish)} qty={qty} change={(n) => change(dish.id, n)} />}
        <button
          disabled={!dish.available}
          className="primary flex-1"
          onClick={() => {
            if (!qty) change(dish.id, 1);
            close();
            setDrawer("customer");
          }}
        >
          <ShoppingBag size={18} />
          {qty ? t("View cart", "ቅርጫት ይመልከቱ") : t("Add to cart", "ወደ ቅርጫት ያክሉ")}
        </button>
      </div>
    </Modal>
  );
}
const initial = { sort: 0, popular: false, fasting: false, price: "" };
export default function Menu() {
  const { t, basket, favorites } = useStore();
  const { menu } = basket();
  const saved = useLocation().pathname === "/favorites";
  const [category, setCategory] = useState<Category>("All Items");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(initial);
  const [draft, setDraft] = useState<typeof initial | null>(null);
  const [selected, setSelected] = useState(0);
  const dish = menu.find((d) => d.id === selected && d.available);
  const active = !!(filter.sort || filter.price || filter.popular || filter.fasting);
  const search = query.trim().toLowerCase();
  const list = menu.filter(
    (d) =>
      d.available &&
      (!saved || favorites.includes(d.id)) &&
      (category === "All Items" ||
        d.category === category ||
        (category === "Fasting" && d.fasting)) &&
      (!filter.price || d.price <= Number(filter.price)) &&
      (!filter.popular || d.popular) &&
      (!filter.fasting || d.fasting) &&
      [d.name, d.am, d.description, d.detailAm].some((s) => s.toLowerCase().includes(search)),
  );
  if (filter.sort) list.sort((a, b) => (filter.sort === 1 ? a.price - b.price : b.price - a.price));
  const reset = () => {
    setFilter(initial);
    setCategory("All Items");
    setQuery("");
  };
  return (
    <div className="wrap menu-page">
      {!saved && <Hero select={setSelected} busy={!!dish || !!draft} />}
      <div className="menu-head row justify-between">
        <div className="menu-title row">
          <h2>{saved ? t("Favorites", "ተወዳጆች") : t("Our Menu", "የምግብ ዝርዝር")}</h2>
          <MenuSwitch />
        </div>
        <div className="row search-tools">
          <label className="search row">
            <Search size={20} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search dishes...", "ምግብ ይፈልጉ...")}
            />
          </label>
          <button
            className={"filter " + (active ? "on" : "")}
            aria-label={t("Filters", "ማጣሪያ")}
            onClick={() => setDraft(filter)}
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>
      </div>
      <div className="categories" role="group" aria-label={t("Menu categories", "የምግብ ምድቦች")}>
        {categories.map((cat, i) => {
          const Icon = icons[i];
          return (
            <button
              key={cat}
              aria-pressed={cat === category}
              onClick={(e) => {
                setCategory(cat);
                e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
            >
              <Icon size={19} />
              {t(cat, labels[i])}
            </button>
          );
        })}
        {active && (
          <button onClick={() => setFilter(initial)}>
            <X size={16} />
            {t("Clear filters", "ማጣሪያ ያጽዱ")}
          </button>
        )}
      </div>
      <div className="dish-grid" key={category}>
        {list.map((d) => (
          <DishCard key={d.id} dish={d} open={() => setSelected(d.id)} />
        ))}
      </div>
      {!list.length && (
        <div className="empty">
          {saved && !favorites.length ? (
            <>
              <Heart />
              <h3>{t("No favorites yet", "ገና ተወዳጅ ምግብ የለም")}</h3>
              <Link className="secondary" to="/">
                {t("Explore menu", "ምግቦችን ይመልከቱ")}
              </Link>
            </>
          ) : (
            <>
              <SearchX />
              <h3>{t("No dishes found", "ምንም ምግብ አልተገኘም")}</h3>
              <button className="secondary" onClick={reset}>
                {t("Clear search & filters", "ፍለጋ እና ማጣሪያ ያጽዱ")}
              </button>
            </>
          )}
        </div>
      )}
      {dish && <Details dish={dish} close={() => setSelected(0)} />}
      {draft && (
        <Modal title={t("Filters", "ማጣሪያ")} close={() => setDraft(null)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              setFilter(draft);
              setDraft(null);
            }}
          >
            <label>
              {t("Sort by", "አደረዳደር")}
              <select
                value={draft.sort}
                onChange={(e) => setDraft({ ...draft, sort: Number(e.target.value) })}
              >
                {[
                  t("Recommended", "የሚመከር"),
                  t("Price: Low to high", "ከዝቅተኛ ዋጋ"),
                  t("Price: High to low", "ከከፍተኛ ዋጋ"),
                ].map((v, i) => (
                  <option key={i} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Maximum price (ETB)", "ከፍተኛ ዋጋ (ብር)")}
              <input
                type="number"
                min="1"
                value={draft.price}
                placeholder={t("Any price", "ማንኛውም ዋጋ")}
                onChange={(e) => setDraft({ ...draft, price: e.target.value })}
              />
            </label>
            {(["popular", "fasting"] as const)
              .filter((k) => draft[k] || menu.some((d) => d[k]))
              .map((k) => (
                <label key={k} className="row">
                  <input
                    type="checkbox"
                    checked={draft[k]}
                    onChange={() => setDraft({ ...draft, [k]: !draft[k] })}
                  />
                  {k === "popular" ? t("Popular", "ተወዳጅ") : t("Fasting", "የጾም")}
                </label>
              ))}
            <div className="row">
              <button className="secondary" type="button" onClick={() => setDraft(initial)}>
                {t("Reset", "አጽዳ")}
              </button>
              <button className="primary flex-1">{t("Apply filters", "አጣራ")}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
