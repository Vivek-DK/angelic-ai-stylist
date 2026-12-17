import { Link } from "react-router-dom";

import { PUBLIC_NAV_ITEMS } from "../Layout/navigation";

// Public footer (P1). Only links to existing routes; no invented business
// details, social accounts or policies.
const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-subtle bg-surface-muted font-body text-primary">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-12 md:grid-cols-[2fr_1fr] md:px-8">
        <div>
          <p className="m-0 font-editorial text-2xl font-semibold tracking-[0.08em] uppercase">
            Angelic
          </p>
          <p className="mt-3 mb-0 max-w-[44ch] text-sm leading-relaxed text-secondary">
            AI-assisted colour and face-shape analysis to help you choose shades
            and styles that suit you.
          </p>
        </div>

        <nav aria-label="Footer">
          <ul className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-1 p-0">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="ag-focusable inline-flex min-h-11 items-center rounded-sm text-sm text-primary no-underline hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-subtle">
        <p className="mx-auto my-0 max-w-[1200px] px-4 py-4 text-xs text-secondary md:px-8">
          © {year} Angelic. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
