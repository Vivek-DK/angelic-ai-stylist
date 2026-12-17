import "./Chip.css";

// Static label by default. With `onClick` it becomes a toggle button and
// exposes its state through aria-pressed (never colour alone).
const Chip = ({
  selected = false,
  onClick,
  leadingIcon = null,
  className = "",
  children,
  ...rest
}) => {
  const classes = [
    "ag-chip",
    selected ? "ag-chip--selected" : "",
    onClick ? "ag-chip--interactive ag-focusable" : "",
    className
  ].filter(Boolean).join(" ");

  const content = (
    <>
      {leadingIcon && <span className="ag-chip__icon" aria-hidden="true">{leadingIcon}</span>}
      <span>{children}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        aria-pressed={selected}
        onClick={onClick}
        {...rest}
      >
        {content}
      </button>
    );
  }

  return (
    <span className={classes} {...rest}>
      {content}
    </span>
  );
};

export default Chip;
