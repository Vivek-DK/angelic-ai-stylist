import { FiAlertCircle } from "react-icons/fi";

import Button from "../Button/Button";
import "./ErrorState.css";

// Inline error with an optional retry. role="alert" announces it once.
const ErrorState = ({
  title = "Something went wrong",
  message = "",
  onRetry,
  retryLabel = "Try again",
  className = ""
}) => {
  return (
    <div className={`ag-error ${className}`.trim()} role="alert">
      <FiAlertCircle className="ag-error__icon" aria-hidden="true" />

      <div className="ag-error__content">
        <p className="ag-error__title">{title}</p>

        {message && <p className="ag-error__message">{message}</p>}

        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry} className="ag-error__retry">
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  );
};

export default ErrorState;
