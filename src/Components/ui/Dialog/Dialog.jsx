import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiX } from "react-icons/fi";

import Button from "../Button/Button";
import "./Dialog.css";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Alias so the existing ESLint config sees `motion` as used.
const MotionDiv = motion.div;

// Accessible modal: role="dialog", aria-modal, labelled by its title,
// focus moved inside and trapped, Escape and overlay click close it, focus
// returns to the trigger. Becomes a bottom sheet below 768 px.
const Dialog = ({
  open,
  onClose,
  title,
  description = "",
  actions = null,
  closeOnOverlay = true,
  initialFocusRef = null,
  children
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const trigger = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    const firstTarget =
      initialFocusRef?.current || panel?.querySelector(FOCUSABLE) || panel;
    firstTarget?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== "Tab" || !panel) return;

      const items = Array.from(panel.querySelectorAll(FOCUSABLE));
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (trigger && typeof trigger.focus === "function") trigger.focus();
    };
  }, [open, initialFocusRef]);

  const handleOverlayMouseDown = (event) => {
    if (closeOnOverlay && event.target === event.currentTarget) {
      onCloseRef.current?.();
    }
  };

  const transition = reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] };

  return createPortal(
    <AnimatePresence>
      {open && (
        <MotionDiv
          className="ag-dialog-overlay ag-motion-safe"
          onMouseDown={handleOverlayMouseDown}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition}
        >
          <MotionDiv
            ref={panelRef}
            className="ag-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            tabIndex={-1}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={transition}
          >
            <header className="ag-dialog__header">
              <h2 id={titleId} className="ag-dialog__title ag-display">
                {title}
              </h2>

              <Button
                variant="quiet"
                size="sm"
                iconOnly
                aria-label="Close dialog"
                onClick={() => onCloseRef.current?.()}
                leadingIcon={<FiX />}
              />
            </header>

            {description && (
              <p id={descriptionId} className="ag-dialog__description">
                {description}
              </p>
            )}

            {children && <div className="ag-dialog__body">{children}</div>}

            {actions && <footer className="ag-dialog__actions">{actions}</footer>}
          </MotionDiv>
        </MotionDiv>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default Dialog;
