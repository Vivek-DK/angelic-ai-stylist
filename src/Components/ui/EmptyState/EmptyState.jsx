import "./EmptyState.css";

// One visual, one sentence, at most one action.
const EmptyState = ({
  icon = null,
  title,
  description = "",
  action = null,
  className = ""
}) => {
  return (
    <section className={`ag-empty ${className}`.trim()}>
      {icon && <div className="ag-empty__icon" aria-hidden="true">{icon}</div>}

      <h3 className="ag-empty__title ag-display">{title}</h3>

      {description && <p className="ag-empty__description">{description}</p>}

      {action && <div className="ag-empty__action">{action}</div>}
    </section>
  );
};

export default EmptyState;
