import React, {

  lazy,

  Suspense,

  useContext,

  useEffect,

  useState

} from "react";

import {

  BrowserRouter,

  Routes,

  Route

} from "react-router-dom";

import {

  ToastContainer

} from "react-toastify";

import "react-toastify/dist/ReactToastify.css";


// ==========================================
// CONTEXT
// ==========================================

import {

  UserContext,

  UserProvider

} from "./context/UserContext";


// ==========================================
// HOOKS
// ==========================================

import useSocketNotifications from "./hooks/useSocketNotifications";

import useLenis from "./hooks/useLenis";


// ==========================================
// COMPONENTS
// ==========================================

import PublicLayout from "./Components/Layout/PublicLayout";

import AppLayout from "./Components/Layout/AppLayout";

import PrivateRoute from "./Components/PrivateRoute";

import ChatWindow from "./Components/Chat-bot/ChatWindow";


// ==========================================
// PAGES
// ==========================================

import Home from "./Pages/Home/Home";

import Analysis from "./Pages/Analysis/Analysis";

import Contact from "./Pages/Contact/Contact";

import Features from "./Pages/Features/Features";

import Login from "./Pages/AuthForms/Login";

import Signup from "./Pages/AuthForms/Signup";

import Dashboard from "./Pages/Dashborad/Dashborad";

import Result from "./Components/Results/Results";

import UserProfile from "./Components/UserProfile/UserProfile";

import ReportPage from "./Pages/ReportPage/ReportPage";

import NotFound from "./Pages/NotFound/NotFound";


// Design-system preview: development builds only. In production
// import.meta.env.DEV is false, so the page is not bundled.

const DesignSystem = import.meta.env.DEV

  ? lazy(() => import("./Pages/DesignSystem/DesignSystem"))

  : null;


// ==========================================
// LAYOUT SELECTION
// ==========================================

// "public": navbar + page (+ footer). "auto": signed-in users get the app
// shell (sidebar / bottom navigation), signed-out users the public shell.
// Access rules are unchanged: PrivateRoute still guards the same routes.

const Shell = ({

  layout = "public",

  footer = true,

  theme,

  setTheme,

  children

}) => {

  const {

    user

  } = useContext(UserContext);

  if (layout === "auto" && user) {

    return (

      <AppLayout

        theme={theme}

        setTheme={setTheme}
      >

        {children}

      </AppLayout>
    );
  }

  return (

    <PublicLayout

      theme={theme}

      setTheme={setTheme}

      showFooter={footer}
    >

      {children}

    </PublicLayout>
  );
};


// ==========================================
// ROUTES
// ==========================================

const AppRoutes = ({ theme, setTheme }) => {

  const shell = (element, options = {}) => (

    <Shell

      theme={theme}

      setTheme={setTheme}

      {...options}
    >

      {element}

    </Shell>
  );

  return (

    <Routes>

      <Route

        path="/"

        element={shell(

          <Home

            theme={theme}

            key={theme}
          />
        )}
      />

      <Route

        path="/analysis"

        element={shell(<Analysis />, { layout: "auto" })}
      />

      <Route

        path="/contact"

        element={shell(<Contact />)}
      />

      <Route

        path="/features"

        element={shell(<Features />)}
      />

      <Route

        path="/login"

        element={shell(<Login />, { footer: false })}
      />

      <Route

        path="/signup"

        element={shell(<Signup />, { footer: false })}
      />

      <Route

        path="/results"

        element={shell(<Result />, { layout: "auto" })}
      />

      <Route

        path="/report/:id"

        element={shell(<ReportPage />, { layout: "auto" })}
      />

      {/* ======================================
          PRIVATE ROUTES
      ====================================== */}

      <Route

        path="/dashboard"

        element={shell(

          <PrivateRoute>

            <Dashboard />

          </PrivateRoute>,

          { layout: "auto" }
        )}
      />

      <Route

        path="/user-profile"

        element={shell(

          <PrivateRoute>

            <UserProfile />

          </PrivateRoute>,

          { layout: "auto" }
        )}
      />

      {DesignSystem && (

        <Route

          path="/design-system"

          element={shell(

            <Suspense fallback={null}>

              <DesignSystem />

            </Suspense>,

            { footer: false }
          )}
        />
      )}

      {/* ======================================
          404 — unmatched routes only
      ====================================== */}

      <Route

        path="*"

        element={shell(<NotFound />)}
      />

    </Routes>
  );
};


// ==========================================
// APP
// ==========================================

const App = () => {

  const [theme, setTheme] =
    useState(

      localStorage.getItem(
        "theme"
      ) || "light"
    );


  // ========================================
  // SOCKET NOTIFICATIONS
  // ========================================

  useSocketNotifications();


  // ========================================
  // SMOOTH SCROLL (single Lenis instance)
  // ========================================

  useLenis();


  // ========================================
  // THEME
  // ========================================

  useEffect(() => {

    // Swap only the theme class: other body classes (e.g.
    // ag-has-bottom-nav from MobileBottomNav) must survive a theme change.
    document.body.classList.remove(
      "light",
      "dark"
    );

    document.body.classList.add(
      theme
    );

    localStorage.setItem(
      "theme",
      theme
    );

  }, [theme]);


  return (

    <BrowserRouter>

      <UserProvider>

        <div className={`app ${theme}`}>

          {/* ================================
              TOAST
          ================================= */}

          <ToastContainer

            position="top-right"

            autoClose={3000}
          />


          {/* ================================
              ROUTES (each wrapped in its layout)
          ================================= */}

          <AppRoutes

            theme={theme}

            setTheme={setTheme}
          />


          {/* ================================
              AI CHATBOT
          ================================= */}

          <ChatWindow />

        </div>

      </UserProvider>

    </BrowserRouter>
  );
};

export default App;