import { NavLink } from "react-router-dom";

import { Logo } from "../Atelier";
import { SIDEBAR_NAV_ITEMS, openChat } from "./navigation";
import ProfileMenu from "./ProfileMenu";

// Authenticated sidebar (restyled in U1 "Atelier"): full width from 1024 px,
// compact icon rail from 768–1023 px (labels stay available to assistive
// technology), hidden below 768 px where the bottom navigation takes over.
// "Stylist" has no route: it opens the existing chatbot.

const baseItem =
  "ag-focusable box-border flex min-h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-sm border-0 px-3.5 font-body text-[0.906rem] no-underline transition-colors duration-150 motion-reduce:transition-none lg:justify-start";

const itemClass = ({ isActive }) =>
  `${baseItem} ${
    isActive
      ? "bg-brand-soft font-semibold text-brand"
      : "bg-transparent font-medium text-secondary hover:bg-sand hover:text-primary"
  }`;

const Sidebar = () => {
  return (
    <aside
      aria-label="Sidebar"
      className="fixed inset-y-0 left-0 z-[900] hidden w-[72px] flex-col border-r border-soft bg-surface font-body text-primary md:flex lg:w-[264px]"
    >
      <div className="flex h-20 items-center justify-center px-3 lg:justify-start lg:px-6">
        <Logo size="sm" label={<span className="hidden lg:inline">Angelic</span>} className="min-h-11 min-w-11 justify-center rounded-sm" />
      </div>

      <nav aria-label="App" className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const content = (
              <>
                <Icon aria-hidden="true" className="shrink-0 text-lg" />
                <span className="sr-only lg:not-sr-only">{item.label}</span>
              </>
            );

            return (
              <li key={item.label}>
                {item.action === "open-chat" ? (
                  <button type="button" onClick={openChat} className={itemClass({ isActive: false })} title={item.label}>
                    {content}
                  </button>
                ) : (
                  <NavLink to={item.to} className={itemClass} title={item.label}>
                    {content}
                  </NavLink>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex flex-col items-center gap-2 border-t border-soft p-3 lg:items-stretch">
        <div className="hidden lg:block">
          <ProfileMenu variant="sidebar" placement="up" />
        </div>
        <div className="lg:hidden">
          <ProfileMenu variant="compact" placement="up" />
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
