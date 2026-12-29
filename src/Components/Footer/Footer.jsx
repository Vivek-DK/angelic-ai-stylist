import { Link } from "react-router-dom";

import { Logo } from "../Atelier";
import { PUBLIC_NAV_ITEMS } from "../Layout/navigation";

// Public footer (restyled in U1 "Atelier"). Only links to existing routes;
// no invented business details, social accounts or policies. Extra bottom
// space below 768 px keeps the last line clear of the round chat button.
const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-soft bg-surface font-body text-primary">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-4 pt-7 pb-[88px] md:flex-row md:items-center md:gap-8 md:px-8 md:pb-7">
        <Logo size="sm" className="rounded-sm" />

        <nav aria-label="Footer">
          <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="ag-focusable inline-flex min-h-11 items-center rounded-sm text-sm text-secondary no-underline hover:text-brand"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="m-0 text-sm text-secondary md:ml-auto">
          Results are AI estimates, not professional advice. © {year} Angelic
        </p>
      </div>
    </footer>
  );
};

export default Footer;
