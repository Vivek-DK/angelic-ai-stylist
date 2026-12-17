import { Link } from "react-router-dom";

import MobileBottomNav from "./MobileBottomNav";
import ProfileMenu from "./ProfileMenu";
import Sidebar from "./Sidebar";
import ThemeToggle from "./ThemeToggle";

// Signed-in shell: sidebar (≥ 768 px), slim top bar + bottom navigation
// (< 768 px). Page content renders unchanged inside the content wrapper (a div, because
// existing pages already render their own <main>).
const AppLayout = ({ theme, setTheme, children }) => {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar theme={theme} setTheme={setTheme} />

      <header className="sticky top-0 z-[900] flex h-14 items-center justify-between border-b border-subtle bg-background px-4 font-body md:hidden">
        <Link
          to="/"
          className="ag-focusable inline-flex min-h-11 items-center rounded-sm font-editorial text-xl font-semibold tracking-[0.08em] text-primary uppercase no-underline"
        >
          Angelic
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle theme={theme} setTheme={setTheme} />
          <ProfileMenu variant="compact" placement="down" />
        </div>
      </header>

      <div
        id="main-content"
        className="min-w-0 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0 md:pl-[72px] lg:pl-[264px]"
      >
        {children}
      </div>

      <MobileBottomNav />
    </div>
  );
};

export default AppLayout;
