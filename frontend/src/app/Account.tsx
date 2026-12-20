import { Link, useLocation, useNavigate } from "react-router";
import { useState } from "react";
import { BriefcaseBusiness, ArrowRight, UserRound, LogOut, Eye, EyeOff } from "lucide-react";
import { api, demo, type Role } from "./api";
import { useStore } from "./store";
import { phonePattern } from "./Checkout";

export default function Account({ staff = false }: { staff?: boolean }) {
  const { t, update, user } = useStore();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const navigate = useNavigate();
  const register = useLocation().pathname === "/register";
  async function submit(form?: FormData, role?: Role) {
    setBusy(true);
    setError("");
    try {
      if (!staff && user) update(await api.logout(false));
      else
        update(
          await api.auth(
            staff ? "staff" : register ? "register" : "login",
            {
              name: form?.get("name")?.toString().trim(),
              phone: String(form?.get("phone") || ""),
              password: String(form?.get("password") || ""),
            },
            role,
          ),
        );
      if (!staff) navigate("/");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="account wrap">
      <div className="panel stack">
        <div className="avatar">{staff ? <BriefcaseBusiness /> : <UserRound />}</div>
        <h2>
          {staff
            ? "Staff portal"
            : user || (register ? t("Create account", "መለያ ይፍጠሩ") : t("Log in", "ግባ"))}
        </h2>
        {user && !staff ? (
          <>
            <Link className="secondary" to="/orders">
              {t("My Orders", "ትዕዛዞቼ")}
            </Link>
            <button className="primary" onClick={() => submit()}>
              <LogOut size={18} />
              {t("Log out", "ውጣ")}
            </button>
          </>
        ) : staff && demo ? (
          <>
            <p className="muted">
              Choose a demo workspace. Changes are shared across views in this tab until you reload.
            </p>
            {(["Cashier", "Waiter", "Owner"] as const).map((role) => (
              <button
                className="secondary justify-between"
                key={role}
                disabled={busy}
                onClick={() => submit(undefined, role)}
              >
                {role}
                <ArrowRight size={18} />
              </button>
            ))}
          </>
        ) : (
          <>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                submit(new FormData(e.currentTarget));
              }}
            >
              {demo && (
                <p className="notice">
                  {t(
                    "Preview only. Register with test details, not a real password. Accounts reset on reload.",
                    "ለሙከራ ብቻ። እውነተኛ የይለፍ ቃል አይጠቀሙ።",
                  )}
                </p>
              )}
              {register && (
                <label>
                  {t("Full name", "ሙሉ ስም")}
                  <input required pattern=".*\S.*" maxLength={60} name="name" autoComplete="name" />
                </label>
              )}
              <label>
                {t("Mobile number", "ስልክ ቁጥር")}
                <input
                  type="tel"
                  required
                  pattern={phonePattern}
                  name="phone"
                  placeholder="09XXXXXXXX"
                  autoComplete="username"
                />
              </label>
              <label>
                {t("Password", "የይለፍ ቃል")}
                <div className="password-field relative">
                  <input
                    type={show ? "text" : "password"}
                    required
                    minLength={8}
                    name="password"
                    placeholder={t("At least 8 characters", "ቢያንስ 8 ፊደላት")}
                    autoComplete={register ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    className="absolute right-0 bottom-0 size-12 grid place-items-center"
                    aria-label="Show password"
                    aria-pressed={show}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </label>
              <button className="primary" disabled={busy}>
                {register ? t("Register", "ይመዝገቡ") : t("Log in", "ግባ")}
                <ArrowRight size={17} />
              </button>
            </form>
            {!staff && (
              <p>
                {register ? t("Already registered?", "ተመዝግበዋል?") : t("New here?", "አዲስ ነዎት?")}{" "}
                <Link className="text-link" to={register ? "/login" : "/register"}>
                  {register ? t("Log in", "ግባ") : t("Register", "ይመዝገቡ")}
                </Link>
              </p>
            )}
          </>
        )}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <Link className="row justify-center muted" to={staff ? "/" : "/staff"}>
          {staff ? (
            "Back to menu"
          ) : (
            <>
              <BriefcaseBusiness size={16} />
              {t("Staff portal", "የሰራተኞች መግቢያ")}
            </>
          )}
        </Link>
      </div>
    </div>
  );
}
