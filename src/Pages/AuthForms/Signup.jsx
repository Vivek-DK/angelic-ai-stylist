import React, {

  useContext,

  useEffect,

  useId,

  useState

} from "react";

// Legacy stylesheet stays imported (unchanged) until the CSS cleanup phase.
import "./Signup.css";

import {

  toast

} from "react-toastify";

import {

  Link,

  Navigate,

  useNavigate

} from "react-router-dom";

import {
  FiCheck,
  FiCircle,
  FiEdit2
} from "react-icons/fi";

import {

  UserContext

} from "../../context/UserContext";

import {

  signupSchema

} from "../../validators/authValidator";

// Same Node client and base URL as login/signup (VITE_NODE_API_URL), so both
// signup steps reach the same backend.
import { sendOtp as requestOtp } from "../../utils/api";

import AuthLayout from "../../Components/Auth/AuthLayout";

import PasswordField from "../../Components/Auth/PasswordField";

import {
  Button,
  Input
} from "../../Components/ui";


const RESEND_COOLDOWN_SECONDS = 60;

// Mirrors the existing password rules in authValidator (6–30 characters,
// letters and numbers). Display only — Joi remains the source of truth.
const PASSWORD_RULES = [
  { id: "length", label: "6–30 characters", test: (p) => p.length >= 6 && p.length <= 30 },
  { id: "letter", label: "At least one letter", test: (p) => /[A-Za-z]/.test(p) },
  { id: "number", label: "At least one number", test: (p) => /\d/.test(p) }
];


// Seconds → "m:ss" for the resend countdown (display only).
const formatCountdown = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;


// Joi details → { field: firstMessage }
const toFieldErrors = (error) => {

  const errors = {};

  error.details.forEach((detail) => {

    const key = detail.path[0];

    if (!errors[key]) errors[key] = detail.message;
  });

  return errors;
};


const Signup = () => {

  const navigate =
    useNavigate();

  const { signup, user, loading: authLoading } =
    useContext(UserContext);

  const [step, setStep] =
    useState(1);

  const [loading, setLoading] =
    useState(false);

  const [resending, setResending] =
    useState(false);

  const [form, setForm] =
    useState({

      name: "",

      email: "",

      password: "",

      otp: ""
    });

  // Frontend only: never sent to the backend.
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [fieldErrors, setFieldErrors] =
    useState({});

  const [formError, setFormError] =
    useState("");

  // Email the current code was sent to, and when Resend unlocks.
  const [sentEmail, setSentEmail] =
    useState("");

  const [cooldownUntil, setCooldownUntil] =
    useState(0);

  const [secondsLeft, setSecondsLeft] =
    useState(0);

  // Presentation only: which OTP box shows the caret.
  const [otpFocused, setOtpFocused] =
    useState(false);

  const otpId = `ag-otp-${useId()}`;


  // =========================================
  // RESEND COOLDOWN TIMER
  // =========================================

  useEffect(() => {

    if (!cooldownUntil) return undefined;

    const tick = () => {

      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));

      setSecondsLeft(left);

      if (left === 0) setCooldownUntil(0);
    };

    tick();

    const timer = setInterval(tick, 1000);

    return () => clearInterval(timer);

  }, [cooldownUntil]);


  const normalizedEmail =
    form.email.trim().toLowerCase();


  const handleChange =
    (e) => {

      const { name, value } = e.target;

      setForm({

        ...form,

        // OTP: digits only, at most 6.
        [name]:
          name === "otp"
            ? value.replace(/\D/g, "").slice(0, 6)
            : value
      });

      if (fieldErrors[name]) setFieldErrors((f) => ({ ...f, [name]: "" }));
    };


  // Same request as before: POST /api/auth/send-otp { email }.
  // Returns true when the code was sent.
  const deliverOtp =
    async () => {

      try {

        await requestOtp(normalizedEmail);

        toast.success(
          "OTP sent successfully"
        );

        setSentEmail(normalizedEmail);

        setCooldownUntil(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);

        return true;

      } catch (err) {

        const message =
          err?.status === 429
            ? "Too many attempts. Please wait a few minutes before requesting another code."
            : err?.message || "Failed to send OTP";

        setFormError(message);

        toast.error(message);

        return false;
      }
    };


  // ==========================================
  // STEP 1 — DETAILS → SEND OTP
  // ==========================================

  const handleSendOtp =
    async (e) => {

      e.preventDefault();

      if (loading) return;

      setFormError("");

      const { error } =
        signupSchema.validate(

          {
            name:
              form.name.trim(),

            email:
              form.email.trim(),

            password:
              form.password
          },

          { abortEarly: false }
        );

      const errors = error ? toFieldErrors(error) : {};

      if (!confirmPassword) {
        errors.confirmPassword = "Please confirm your password";
      } else if (confirmPassword !== form.password) {
        errors.confirmPassword = "Passwords do not match";
      }

      if (Object.keys(errors).length > 0) {

        setFieldErrors(errors);

        return;
      }

      setFieldErrors({});

      // Came back via "Change email" without changing it: the code already
      // sent is still valid, so don't request another one yet.
      if (normalizedEmail === sentEmail && secondsLeft > 0) {

        setStep(2);

        return;
      }

      setLoading(true);

      const sent = await deliverOtp();

      setLoading(false);

      if (sent) {

        setForm((f) => ({ ...f, otp: "" }));

        setStep(2);
      }
    };


  // ==========================================
  // STEP 2 — RESEND / CHANGE EMAIL
  // ==========================================

  const handleResend =
    async () => {

      if (resending || secondsLeft > 0) return;

      setFormError("");

      setResending(true);

      await deliverOtp();

      setResending(false);
    };

  const handleChangeEmail =
    () => {

      setFormError("");

      setFieldErrors({});

      setForm((f) => ({ ...f, otp: "" }));

      setStep(1);
    };


  // ==========================================
  // STEP 2 — VERIFY → SIGNUP
  // ==========================================

  const handleSignup =
    async (e) => {

      e.preventDefault();

      if (loading) return;

      setFormError("");

      const { error } =
        signupSchema.validate(

          {
            name:
              form.name.trim(),

            email:
              form.email.trim(),

            password:
              form.password,

            otp:
              form.otp
          },

          { abortEarly: false }
        );

      if (!form.otp) {

        setFieldErrors({ otp: "Enter the 6-digit code" });

        return;
      }

      if (error) {

        const errors = toFieldErrors(error);

        // Details live on step 1; send the user back if they are invalid.
        if (errors.name || errors.email || errors.password) {

          setFieldErrors(errors);

          setStep(1);

          return;
        }

        setFieldErrors(errors);

        return;
      }

      setFieldErrors({});

      try {

        setLoading(true);

        // Same payload as before: name, email, password, otp.
        await signup(

          form.name.trim(),

          normalizedEmail,

          form.password,

          form.otp
        );

        toast.success(
          "Signup successful!"
        );

        navigate("/dashboard", { replace: true });

      } catch (err) {

        const message =
          err?.status === 429
            ? "Too many attempts. Please wait a few minutes and try again."
            : err?.message || "Signup failed";

        setFormError(message);

        toast.error(message);

      } finally {

        setLoading(false);
      }
    };


  // Already signed in: nothing to do here.
  if (!authLoading && user) {

    return <Navigate to="/dashboard" replace />;
  }


  const errorBanner = formError && (

    <p
      role="alert"
      className="at-auth-alert"
    >
      {formError}
    </p>
  );


  return (

    <AuthLayout>

      <p className="at-label">
        Step {step} of 2 · {step === 1 ? "Your details" : "Verify email"}
      </p>

      <div
        aria-hidden="true"
        className="at-auth-steps"
      >
        <i className="is-on" />
        <i className={step === 2 ? "is-on" : ""} />
      </div>

      <h1 className="at-h1 at-auth-title">
        {step === 1
          ? <>Create your <em className="at-accent">account</em></>
          : <>Check your <em className="at-accent">inbox</em></>}
      </h1>


      {step === 1 && (

        <form
          onSubmit={handleSendOtp}
          noValidate
          aria-label="Create account"
          className="at-auth-fields"
        >

          {errorBanner}

          <Input
            label="Name"
            name="name"
            autoComplete="name"
            required
            value={form.name}
            error={fieldErrors.name}
            onChange={handleChange}
          />

          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={form.email}
            error={fieldErrors.email}
            onChange={handleChange}
          />

          <div>

            <PasswordField
              label="Password"
              name="password"
              autoComplete="new-password"
              required
              value={form.password}
              error={fieldErrors.password}
              onChange={handleChange}
            />

            <ul
              aria-label="Password requirements"
              className="at-auth-rules"
            >
              {PASSWORD_RULES.map((rule) => {

                const met = rule.test(form.password);

                return (
                  <li
                    key={rule.id}
                    className={met ? "is-met" : undefined}
                  >
                    {met
                      ? <FiCheck aria-hidden="true" />
                      : <FiCircle aria-hidden="true" className="at-auth-rules__dot" />}
                    <span>{rule.label}</span>
                    <span className="ag-visually-hidden">{met ? "(met)" : "(not met)"}</span>
                  </li>
                );
              })}
            </ul>

          </div>

          <PasswordField
            label="Confirm password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={confirmPassword}
            error={fieldErrors.confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) setFieldErrors((f) => ({ ...f, confirmPassword: "" }));
            }}
          />

          <Button
            type="submit"
            fullWidth
            loading={loading}
            className="at-auth-submit"
          >
            {loading
              ? "Sending OTP..."
              : "Send OTP"}
          </Button>

        </form>
      )}


      {step === 2 && (

        <form
          onSubmit={handleSignup}
          noValidate
          aria-label="Verify email"
          className="at-auth-fields"
        >

          <div className="at-auth-sent">

            <p className="at-body at-auth-lead">
              We sent a 6-digit code to{" "}
              <strong>{sentEmail || normalizedEmail}</strong>
            </p>

            <Button
              variant="quiet"
              size="sm"
              leadingIcon={<FiEdit2 />}
              onClick={handleChangeEmail}
            >
              Change email
            </Button>

          </div>

          {errorBanner}

          {/* Same single input, value and validation as before; the six
              boxes only display form.otp. */}
          <div className={`ag-field ${fieldErrors.otp ? "ag-field--error" : ""}`.trim()}>

            <label className="ag-field__label" htmlFor={otpId}>
              Verification code
              <span className="ag-field__required" aria-hidden="true"> *</span>
            </label>

            <div className={`at-auth-otp ${fieldErrors.otp ? "at-auth-otp--error" : ""}`.trim()}>

              {Array.from({ length: 6 }, (_, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className={`at-auth-otp__box ${otpFocused && i === Math.min(form.otp.length, 5) ? "is-active" : ""}`.trim()}
                >
                  {form.otp[i] || ""}
                </span>
              ))}

              <input
                id={otpId}
                className="at-auth-otp__input"
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                required
                value={form.otp}
                aria-invalid={fieldErrors.otp ? true : undefined}
                aria-describedby={[fieldErrors.otp ? `${otpId}-error` : "", `${otpId}-helper`].filter(Boolean).join(" ")}
                onChange={handleChange}
                onFocus={(e) => {
                  setOtpFocused(true);
                  // Typing always continues after the last digit.
                  const end = e.target.value.length;
                  e.target.setSelectionRange(end, end);
                }}
                onClick={(e) => {
                  const end = e.target.value.length;
                  e.target.setSelectionRange(end, end);
                }}
                onBlur={() => setOtpFocused(false)}
              />

            </div>

            {fieldErrors.otp && (
              <p id={`${otpId}-error`} className="ag-field__error">
                {fieldErrors.otp}
              </p>
            )}

            <p id={`${otpId}-helper`} className="ag-field__helper">
              It can take a minute for the code to arrive. Check your spam folder too.
            </p>

          </div>

          <div className="at-auth-resend">

            {secondsLeft > 0 ? (

              <span>Resend code in {formatCountdown(secondsLeft)}</span>

            ) : (
              <>
                <span>Didn't get it?</span>

                <Button
                  variant="quiet"
                  size="sm"
                  loading={resending}
                  disabled={loading}
                  onClick={handleResend}
                >
                  {resending
                    ? "Sending..."
                    : "Resend code"}
                </Button>
              </>
            )}

          </div>

          <Button
            type="submit"
            fullWidth
            loading={loading}
            className="at-auth-submit"
          >
            {loading
              ? "Creating Account..."
              : "Verify & Sign Up"}
          </Button>

        </form>
      )}


      <p className="at-auth-switch">

        Already have an account?{" "}

        <Link
          to="/login"
          className="ag-focusable"
        >
          Log in
        </Link>

      </p>

    </AuthLayout>
  );
};

export default Signup;
