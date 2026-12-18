import { useEffect } from "react";
import { NavLink } from "react-router-dom";

import { MOBILE_NAV_ITEMS, openChat } from "./navigation";

// Fixed bottom navigation below 768 px for signed-in users. Exactly five
// items; Stylist opens the existing chatbot. Sets a body class so the
// existing chat launcher can sit above the bar (see styles/tailwind.css).

const baseItem =
  "ag-focusable box-border flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-sm border-0 bg-transparent px-1 font-body text-xs no-underline transition-colors duration-150 motion-reduce:transition-none";

const MobileBottomNav = () => {
  useEffect(() => {
    document.body.classList.add("ag-has-bottom-nav");
    return () => document.body.classList.remove("ag-has-bottom-nav");
  }, []);

  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-[900] border-t border-soft bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-5 gap-1 px-2 py-1">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;

          if (item.action === "open-chat") {
            return (
              <li key={item.label}>
                <button
                  type="button"
                  onClick={openChat}
                  className={`${baseItem} cursor-pointer text-secondary hover:text-primary`}
                >
                  <Icon aria-hidden="true" className="text-xl" />
                  {item.label}
                </button>
              </li>
            );
          }

          return (
            <li key={item.label}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  `${baseItem} ${isActive ? "bg-brand-soft font-semibold text-brand" : "text-secondary hover:text-brand"}`
                }
              >
                <Icon aria-hidden="true" className="text-xl" />
                {item.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default MobileBottomNav;
