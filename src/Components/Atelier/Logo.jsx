import { Link } from "react-router-dom";

// Angelic wordmark: Mulberry tile mark + "Angelic" in the display font.
// size: "md" | "sm". invert: white version for Mulberry backgrounds.
const Logo = ({ to = "/", size = "md", invert = false, label = "Angelic", className = "", onClick, ...rest }) => {
  const classes = [
    "at-logo",
    "ag-focusable",
    size === "sm" ? "at-logo--sm" : "",
    invert ? "at-logo--invert" : "",
    className
  ].filter(Boolean).join(" ");

  const content = (
    <>
      <span className="at-logo__mark" aria-hidden="true" />
      {label}
    </>
  );

  if (!to) {
    return <span className={classes} {...rest}>{content}</span>;
  }

  return (
    <Link to={to} className={classes} onClick={onClick} aria-label="Angelic home" {...rest}>
      {content}
    </Link>
  );
};

export default Logo;
