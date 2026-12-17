import Footer from "../Footer/Footer";
import Navbar from "../Navbar/Navbar";

// Public shell: navbar, page content, optional footer.
const PublicLayout = ({ theme, setTheme, showFooter = true, children }) => {
  return (
    <>
      <Navbar theme={theme} setTheme={setTheme} />
      <div id="main-content" className="min-w-0">
        {children}
      </div>
      {showFooter && <Footer />}
    </>
  );
};

export default PublicLayout;
