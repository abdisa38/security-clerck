import { createBrowserRouter } from "react-router";
import Shell from "./Shell";
import Menu from "./Menu";
import Orders from "./Orders";
const account = async () => ({ Component: (await import("./Account")).default });
export const router = createBrowserRouter([
  {
    path: "/",
    Component: Shell,
    children: [
      { index: true, Component: Menu },
      { path: "favorites", Component: Menu },
      { path: "orders", Component: Orders },
      { path: "login", lazy: account },
      { path: "register", lazy: account },
      { path: "account", lazy: account },
      { path: "staff", lazy: async () => ({ Component: (await import("./Staff")).default }) },
      { path: "*", Component: Menu },
    ],
  },
]);
