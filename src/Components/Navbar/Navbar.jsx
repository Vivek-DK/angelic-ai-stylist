import { useCallback, useContext, useId, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { FiMenu, FiX } from "react-icons/fi";

import { UserContext } from "../../context/UserContext";
import useDismiss from "../../hooks/useDismiss";
import { PUBLIC_NAV_ITEMS } from "../Layout/navigation";
import ProfileMenu from "../Layout/ProfileMenu";
import ThemeToggle from "../Layout/ThemeToggle";

// Public navigation (P1). Same destinations as before; styling via Tailwind
// utilities mapped to the P0 tokens. Logged-in users see the profile menu
// instead of Login.

const linkBase =
  "ag-focusable inline-flex min-h-11 items-center rounded-sm px-3 font-body text-sm no-underline transition-colors duration-150 motion-reduce:transition-none";

const desktopLinkClass = ({ isActive }) =>
  `${linkBase} ${
    isActive
      ? "font-semibold text-primary underline decoration-strong decoration-2 underline-offset-8"
      : "text-secondary hover:text-primary"
  }`;

const mobileLinkClass = ({ isActive }) =>
  `${linkBase} w-full text-base ${
    isActive ? "bg-surface-muted font-semibold text-primary" : "text-primary hover:bg-hover"
  }`;

// Action styles carry no display utility, so callers can combine them with
// responsive visibility (e.g. "hidden md:inline-flex") without conflicts.
const primaryActionClass =
  "ag-focusable min-h-11 items-center justify-center rounded-pill bg-accent px-5 font-body text-sm font-medium text-on-accent no-underline transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none";

const secondaryActionClass =
  "ag-focusable min-h-11 items-center justify-center rounded-pill border border-strong px-5 font-body text-sm font-medium text-primary no-underline transition-colors duration-150 hover:bg-hover motion-reduce:transition-none";

const Navbar = ({ theme, setTheme }) => {
  const { user } = useContext(UserContext);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useDismiss({
    open: menuOpen,
    onClose: closeMenu,
    containerRef: headerRef,
    triggerRef: menuButtonRef
  });

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-[1000] border-b border-subtle bg-background font-body text-primary"
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 md:px-8">
        <Link
          to="/"
          onClick={closeMenu}
          className="ag-focusable inline-flex min-h-11 items-center rounded-sm font-editorial text-2xl font-semibold tracking-[0.08em] text-primary uppercase no-underline"
        >
          Angelic
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="m-0 flex list-none items-center gap-1 p-0">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === "/"} className={desktopLinkClass}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {!user && (
            <Link
              to="/login"
              onClick={closeMenu}
              className={`${linkBase} font-medium text-primary hover:bg-hover`}
            >
              Login
            </Link>
          )}

          <Link to="/analysis" className={`${primaryActionClass} hidden md:inline-flex`}>
            Start Analysis
          </Link>

          {user && <ProfileMenu variant="compact" placement="down" />}

          <ThemeToggle theme={theme} setTheme={setTheme} />

          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((value) => !value)}
            className="ag-focusable inline-flex size-11 cursor-pointer items-center justify-center rounded-pill border border-subtle bg-transparent text-lg text-primary lg:hidden"
          >
            {menuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id={menuId}
          aria-label="Main"
          className="border-t border-subtle bg-background px-4 pt-2 pb-4 lg:hidden"
        >
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  onClick={closeMenu}
                  className={mobileLinkClass}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-col gap-2 border-t border-subtle pt-3 sm:flex-row">
            <Link to="/analysis" onClick={closeMenu} className={`${primaryActionClass} inline-flex sm:flex-1`}>
              Start Analysis
            </Link>
            {!user && (
              <Link to="/signup" onClick={closeMenu} className={`${secondaryActionClass} inline-flex sm:flex-1`}>
                Sign Up
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
};

export default Navbar;
