import "./Card.css";

// Tones: surface | muted (blush) | calm (sage) | highlight (butter).
// Padding: sm | md | lg | none.
const Card = ({
  as = "div",
  tone = "surface",
  padding = "md",
  bordered = true,
  className = "",
  children,
  ...rest
}) => {
  const Tag = as;

  const classes = [
    "ag-card",
    `ag-card--${tone}`,
    `ag-card--pad-${padding}`,
    bordered ? "ag-card--bordered" : "",
    className
  ].filter(Boolean).join(" ");

  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
};

export default Card;
