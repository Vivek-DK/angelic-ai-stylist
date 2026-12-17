import { Link, NavLink } from "react-router-dom";

import { SIDEBAR_NAV_ITEMS } from "./navigation";
import ProfileMenu from "./ProfileMenu";
import ThemeToggle from "./ThemeToggle";

// Authenticated sidebar: full width from 1024 px, compact icon rail from
// 768–1023 px (labels stay available to assistive technology), hidden below
// 768 px where the bottom navigation takes over.

const itemClass = ({ isActive }) =>
  `ag-focusable flex min-h-11 items-center justify-center gap-3 rounded-sm px-3 font-body text-sm no-underline transition-colors duration-150 motion-reduce:transition-none lg:justify-start ${
    isActive
      ? "bg-surface font-semibold text-primary"
      : "text-primary hover:bg-hover"
  }`;

const Sidebar = ({ theme, setTheme }) => {
  return (
    <aside
      aria-label="Sidebar"
      className="fixed inset-y-0 left-0 z-[900] hidden w-[72px] flex-col border-r border-subtle bg-surface-muted font-body text-primary md:flex lg:w-[264px]"
    >
      <div className="flex h-16 items-center justify-center px-3 lg:justify-start lg:px-6">
        <Link
          to="/"
          aria-label="Angelic home"
          className="ag-focusable inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm font-editorial text-2xl font-semibold tracking-[0.08em] text-primary uppercase no-underline"
        >
          <span aria-hidden="true" className="lg:hidden">A</span>
          <span aria-hidden="true" className="hidden lg:inline">Angelic</span>
        </Link>
      </div>

      <nav aria-label="App" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink to={item.to} className={itemClass} title={item.label}>
                  <Icon aria-hidden="true" className="shrink-0 text-lg" />
                  <span className="sr-only lg:not-sr-only">{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex flex-col items-center gap-2 border-t border-subtle p-3 lg:items-stretch">
        <div className="flex justify-center lg:justify-start">
          <ThemeToggle theme={theme} setTheme={setTheme} />
        </div>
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
