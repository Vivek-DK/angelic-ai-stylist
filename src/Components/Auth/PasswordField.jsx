import {
  useId,
  useLayoutEffect,
  useRef,
  useState
} from "react";

import {
  FiEye,
  FiEyeOff
} from "react-icons/fi";

import { Input } from "../ui";


// P0 Input with a show/hide toggle. All other props (label, error,
// helperText, name, value, onChange, autoComplete…) go to Input unchanged.
const PasswordField = ({
  id,
  label = "Password",
  ...rest
}) => {

  const generatedId = useId();

  const inputId = id || `ag-password-${generatedId}`;

  const wrapperRef = useRef(null);

  const [visible, setVisible] = useState(false);

  // The toggle sits over the input's right edge. Input renders the label
  // (and any legacy global label styles) above the control, so the control's
  // offset is measured rather than hard-coded.
  const [controlTop, setControlTop] = useState(null);

  useLayoutEffect(() => {

    const wrapper = wrapperRef.current;

    const control = wrapper?.querySelector("input");

    if (!control) return undefined;

    // Centre the 44 px toggle on the control.
    const measure = () =>
      setControlTop(control.offsetTop + (control.offsetHeight - 44) / 2);

    measure();

    if (typeof ResizeObserver === "undefined") return undefined;

    const observer = new ResizeObserver(measure);

    observer.observe(wrapper);

    return () => observer.disconnect();

  }, []);


  return (

    <div ref={wrapperRef} className="relative">

      <Input
        id={inputId}
        label={label}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        style={{ paddingRight: "3.25rem" }}
        {...rest}
      />

      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={inputId}
        className="ag-focusable absolute right-0 inline-flex size-11 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent p-0 text-lg text-secondary hover:text-primary"
        style={{
          top: controlTop ?? 0,
          visibility: controlTop === null ? "hidden" : "visible"
        }}
      >
        {visible
          ? <FiEyeOff aria-hidden="true" />
          : <FiEye aria-hidden="true" />}
      </button>

    </div>
  );
};

export default PasswordField;
