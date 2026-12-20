import { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { api, demo, type Snapshot } from "./api";
import { pricedMenu, type Audience, type Dish } from "./menuData";

export function useRestaurant() {
  const [data, setData] = useState<Snapshot>({
    menu: [],
    tables: [],
    orders: [],
    user: null,
    role: null,
    open: false,
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [am, setAm] = useState(false);
  const t = (en: string, amh: string) => (am ? amh : en);
  const name = (dish: Dish) => t(dish.name, dish.am);
  const [customerTable, selectTable] = useState(demo ? 7 : 0);
  const [counterTable, setCounterTable] = useState(1);
  const [audience, setAudience] = useState<Audience>("Staff");
  const [counterAudience, setCounterAudience] = useState<Audience>("Staff");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [counter, setCounter] = useState<Record<number, number>>({});
  const [drawer, setDrawer] = useState<"customer" | "counter" | null>(null);
  const [chooseTable, setChooseTable] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [note, setNote] = useState("");
  const [counterNote, setCounterNote] = useState("");
  useEffect(() => {
    if (!data.user) {
      setFavorites([]);
      setCart({});
      setNote("");
    }
  }, [data.user]);
  const revision = useRef(0);
  const update = useCallback((next: Snapshot) => {
    revision.current++;
    setData(next);
    setReady(true);
    setError("");
  }, []);
  const report = useCallback(
    (e: unknown) => setError(e instanceof Error ? e.message : "Please try again."),
    [],
  );
  const refresh = useCallback(async () => {
    const stamp = ++revision.current;
    try {
      const next = await api.state();
      if (stamp === revision.current) update(next);
    } catch (e) {
      if (stamp === revision.current) report(e);
    }
  }, [update, report]);
  useEffect(() => {
    refresh();
    if (!demo) {
      const id = setInterval(refresh, 5000);
      return () => clearInterval(id);
    }
  }, [refresh]);
  useEffect(() => {
    document.documentElement.lang = am ? "am" : "en";
  }, [am]);
  const customerMenu = pricedMenu(data.menu, audience);
  const counterMenu = pricedMenu(data.menu, counterAudience);
  function basket(staff = false) {
    const counts = staff ? counter : cart,
      set = staff ? setCounter : setCart;
    const tier = staff ? counterAudience : audience;
    const menu = staff ? counterMenu : customerMenu;
    const items = menu
      .filter((d) => counts[d.id] > 0)
      .map((dish) => ({ dish, quantity: counts[dish.id] }));
    return {
      menu,
      audience: tier,
      switchMenu: (next: Audience) => {
        set({});
        (staff ? setCounterNote : setNote)("");
        (staff ? setCounterAudience : setAudience)(next);
      },
      items,
      count: items.reduce((n, l) => n + l.quantity, 0),
      counts,
      change: (id: number, delta: number) =>
        set((previous) => ({
          ...previous,
          [id]: Math.max(0, Math.min(99, (previous[id] || 0) + delta)),
        })),
      table: staff
        ? data.tables.includes(counterTable)
          ? counterTable
          : data.tables[0]
        : data.tables.includes(customerTable)
          ? customerTable
          : 0,
      setTable: staff ? setCounterTable : selectTable,
      note: staff ? counterNote : note,
      setNote: staff ? setCounterNote : setNote,
      clear: () => {
        set({});
        (staff ? setCounterNote : setNote)("");
      },
    };
  }
  const toggle = (id: number) =>
    setFavorites((list) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id]));
  return {
    ...data,
    update,
    report,
    refresh,
    ready,
    error,
    am,
    t,
    setAm,
    name,
    basket,
    favorites,
    toggle,
    drawer,
    setDrawer,
    chooseTable,
    setChooseTable,
    receipt,
    setReceipt,
    selectTable,
  };
}
export const Store = createContext<ReturnType<typeof useRestaurant> | null>(null);
export const useStore = () => useContext(Store)!;
