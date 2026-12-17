import { FiMoon, FiSun } from "react-icons/fi";

// Uses the existing App theme state (light | dark → body class).
const ThemeToggle = ({ theme, setTheme, className = "" }) => {
  const isDark = theme === "dark";
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={`ag-focusable inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill border border-subtle bg-transparent text-lg text-primary transition-colors duration-150 hover:bg-hover motion-reduce:transition-none ${className}`}
    >
      {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
    </button>
  );
};

export default ThemeToggle;
