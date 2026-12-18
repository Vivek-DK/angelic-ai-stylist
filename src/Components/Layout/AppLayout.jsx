import { Logo } from "../Atelier";
import MobileBottomNav from "./MobileBottomNav";
import ProfileMenu from "./ProfileMenu";
import Sidebar from "./Sidebar";

// Signed-in shell: sidebar (≥ 768 px), slim top bar + bottom navigation
// (< 768 px). Page content renders unchanged inside the content wrapper (a div, because
// existing pages already render their own <main>).
const AppLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />

      <header className="sticky top-0 z-[900] flex h-14 items-center justify-between border-b border-soft bg-surface px-4 font-body md:hidden">
        <Logo size="sm" className="min-h-11 rounded-sm" />
        <div className="flex items-center gap-2">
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
