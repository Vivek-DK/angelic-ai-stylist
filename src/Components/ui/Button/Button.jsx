import "./Button.css";

// Variants: primary | secondary | quiet | danger. Sizes: sm | md | lg.
// Icon-only buttons must pass an aria-label.
const Button = ({
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled = false,
  fullWidth = false,
  iconOnly = false,
  leadingIcon = null,
  trailingIcon = null,
  className = "",
  children,
  ...rest
}) => {
  if (import.meta.env.DEV && iconOnly && !rest["aria-label"]) {
    console.warn("Button: iconOnly buttons need an aria-label.");
  }

  const classes = [
    "ag-button",
    "ag-focusable",
    `ag-button--${variant}`,
    `ag-button--${size}`,
    fullWidth ? "ag-button--full" : "",
    iconOnly ? "ag-button--icon" : "",
    loading ? "ag-button--loading" : "",
    className
  ].filter(Boolean).join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="ag-button__spinner" aria-hidden="true" />}
      {!loading && leadingIcon && (
        <span className="ag-button__icon" aria-hidden="true">{leadingIcon}</span>
      )}
      {children && <span className="ag-button__label">{children}</span>}
      {!loading && trailingIcon && (
        <span className="ag-button__icon" aria-hidden="true">{trailingIcon}</span>
      )}
    </button>
  );
};

export default Button;
