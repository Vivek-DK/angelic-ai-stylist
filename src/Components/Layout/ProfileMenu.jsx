import { useCallback, useContext, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FiGrid, FiLogOut, FiUser } from "react-icons/fi";

import { UserContext } from "../../context/UserContext";
import useDismiss from "../../hooks/useDismiss";
import { Button, Dialog } from "../ui";

// Profile disclosure menu shared by the public navbar, the app top bar and
// the sidebar. Logout reuses the existing UserContext.logout() and mirrors
// the existing UserProfile flow (confirm → logout → toast → /login).
const ProfileMenu = ({ variant = "compact", placement = "down" }) => {
  const { user, logout } = useContext(UserContext);
  const navigate = useNavigate();
  const menuId = useId();

  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const containerRef = useRef(null);
  const triggerRef = useRef(null);

  const close = useCallback(() => setOpen(false), []);

  useDismiss({ open, onClose: close, containerRef, triggerRef });

  if (!user) return null;

  const displayName = user.name || user.email || "Your account";
  const initial = (user.name?.charAt(0) || user.email?.charAt(0) || "A").toUpperCase();

  const handleLogout = () => {
    setConfirmOpen(false);
    logout();
    toast.info("Logged out successfully.");
    navigate("/login");
  };

  const panelPosition =
    placement === "up"
      ? "bottom-full left-0 right-0 mb-2"
      : "right-0 top-full mt-2 w-64";

  const itemClass =
    "ag-focusable box-border flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-sm border-0 bg-transparent px-3 text-left font-body text-sm text-primary no-underline transition-colors duration-150 hover:bg-hover motion-reduce:transition-none";

  return (
    <div ref={containerRef} className={`relative ${variant === "sidebar" ? "w-full" : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={variant === "compact" ? `Account menu for ${displayName}` : undefined}
        onClick={() => setOpen((value) => !value)}
        className={
          variant === "sidebar"
            ? "ag-focusable box-border flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-sm border-0 bg-transparent px-2 text-left font-body text-primary transition-colors duration-150 hover:bg-hover motion-reduce:transition-none"
            : "ag-focusable inline-flex size-11 cursor-pointer items-center justify-center rounded-pill border-0 bg-accent font-body text-sm font-semibold text-on-accent"
        }
      >
        {variant === "sidebar" ? (
          <>
            <span
              aria-hidden="true"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-pill bg-accent text-sm font-semibold text-on-accent"
            >
              {initial}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{displayName}</span>
              {user.email && <span className="block truncate text-xs text-secondary">{user.email}</span>}
            </span>
          </>
        ) : (
          <span aria-hidden="true">{initial}</span>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          className={`absolute z-50 box-border rounded-md border border-subtle bg-surface p-2 font-body text-primary shadow-lift ${panelPosition}`}
        >
          {variant === "compact" && (
            <div className="border-b border-subtle px-3 pt-1 pb-3">
              <p className="m-0 truncate text-sm font-medium">{displayName}</p>
              {user.email && <p className="m-0 truncate text-xs text-secondary">{user.email}</p>}
            </div>
          )}

          <ul className="m-0 list-none p-0 pt-1">
            <li>
              <Link to="/dashboard" className={itemClass} onClick={close}>
                <FiGrid aria-hidden="true" /> Overview
              </Link>
            </li>
            <li>
              <Link to="/user-profile" className={itemClass} onClick={close}>
                <FiUser aria-hidden="true" /> Profile
              </Link>
            </li>
            <li>
              <button
                type="button"
                className={itemClass}
                onClick={() => {
                  close();
                  // Focus the trigger first so the dialog returns focus there.
                  triggerRef.current?.focus();
                  setConfirmOpen(true);
                }}
              >
                <FiLogOut aria-hidden="true" /> Log out
              </button>
            </li>
          </ul>
        </div>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Log out?"
        description="Your current session will end."
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleLogout}>
              Log out
            </Button>
          </>
        }
      />
    </div>
  );
};

export default ProfileMenu;
