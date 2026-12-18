import Footer from "../Footer/Footer";
import Navbar from "../Navbar/Navbar";

// Public shell: navbar, page content, optional footer. A full-height column
// whose content area grows, so the footer sits at the bottom of the window
// on short pages (Analysis, Contact, 404) instead of mid-screen.
const PublicLayout = ({ showFooter = true, children }) => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <div id="main-content" className="min-w-0 flex-1">
        {children}
      </div>
      {showFooter && <Footer />}
    </div>
  );
};

export default PublicLayout;
