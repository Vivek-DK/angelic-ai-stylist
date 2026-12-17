import { useId } from "react";

import "./Input.css";

// Always renders a visible label. Pass `multiline` for a textarea.
// Helper and error text are linked with aria-describedby.
const Input = ({
  label,
  id,
  helperText = "",
  error = "",
  multiline = false,
  required = false,
  className = "",
  ...rest
}) => {
  const generatedId = useId();
  const inputId = id || `ag-input-${generatedId}`;
  const helperId = helperText ? `${inputId}-helper` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(" ") || undefined;

  const Field = multiline ? "textarea" : "input";

  return (
    <div className={`ag-field ${error ? "ag-field--error" : ""} ${className}`.trim()}>
      <label className="ag-field__label" htmlFor={inputId}>
        {label}
        {required && <span className="ag-field__required" aria-hidden="true"> *</span>}
      </label>

      <Field
        id={inputId}
        className="ag-field__control ag-focusable"
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...rest}
      />

      {error && (
        <p id={errorId} className="ag-field__error">
          {error}
        </p>
      )}

      {helperText && (
        <p id={helperId} className="ag-field__helper">
          {helperText}
        </p>
      )}
    </div>
  );
};

export default Input;
