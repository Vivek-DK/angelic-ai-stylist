import "./Skeleton.css";

// Decorative placeholder. Hidden from assistive technology: the loading
// container should announce itself (e.g. aria-busy or a visually hidden
// "Loading…" message).
const Skeleton = ({
  variant = "rect",
  width,
  height,
  lines = 1,
  className = ""
}) => {
  if (variant === "text") {
    return (
      <span className={`ag-skeleton-text ${className}`.trim()} aria-hidden="true">
        {Array.from({ length: lines }, (_, index) => (
          <span
            key={index}
            className="ag-skeleton ag-skeleton--line"
            style={{ width: index === lines - 1 && lines > 1 ? "60%" : width || "100%" }}
          />
        ))}
      </span>
    );
  }

  return (
    <span
      className={`ag-skeleton ag-skeleton--${variant} ${className}`.trim()}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
};

export default Skeleton;
