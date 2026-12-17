import React, {

  useContext,

  useEffect,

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
  FiDroplet,
  FiEdit2,
  FiMail,
  FiSmile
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

const HIGHLIGHTS = [
  {
    icon: <FiSmile />,
    title: "Skin tone & face shape",
    text: "Get an AI estimate from a single clear photo."
  },
  {
    icon: <FiDroplet />,
    title: "A palette made for you",
    text: "See the colours that flatter you, and the ones to skip."
  },
  {
    icon: <FiMail />,
    title: "Save and share reports",
    text: "Keep every analysis in your account and share it in a tap."
  }
];

// Mirrors the existing password rules in authValidator (6–30 characters,
// letters and numbers). Display only — Joi remains the source of truth.
const PASSWORD_RULES = [
  { id: "length", label: "6–30 characters", test: (p) => p.length >= 6 && p.length <= 30 },
  { id: "letter", label: "At least one letter", test: (p) => /[A-Za-z]/.test(p) },
  { id: "number", label: "At least one number", test: (p) => /\d/.test(p) }
];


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
      className="m-0 rounded-sm border border-danger bg-surface-muted px-4 py-3 text-sm font-medium text-danger"
    >
      {formError}
    </p>
  );


  return (

    <AuthLayout
      eyebrow="Create your account"
      title="Discover the colours that bring out your best."
      intro="Sign up to save your analyses, revisit your palette and share reports."
      highlights={HIGHLIGHTS}
    >

      <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
        Step {step} of 2 · {step === 1 ? "Your details" : "Verify email"}
      </p>

      <div
        aria-hidden="true"
        className="mt-3 grid grid-cols-2 gap-2"
      >
        <span className="h-1 rounded-pill bg-accent" />
        <span className={`h-1 rounded-pill ${step === 2 ? "bg-accent" : "bg-surface-muted"}`} />
      </div>

      <h1 className="mt-5 mb-0 font-editorial text-3xl leading-tight font-medium text-primary">
        {step === 1 ? "Create account" : "Verify your email"}
      </h1>


      {step === 1 && (

        <form
          onSubmit={handleSendOtp}
          noValidate
          aria-label="Create account"
          className="mt-6 flex flex-col gap-5"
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
              className="m-0 mt-3 flex list-none flex-col gap-1 p-0 text-sm"
            >
              {PASSWORD_RULES.map((rule) => {

                const met = rule.test(form.password);

                return (
                  <li
                    key={rule.id}
                    className={`flex items-center gap-2 ${met ? "text-primary" : "text-secondary"}`}
                  >
                    {met
                      ? <FiCheck aria-hidden="true" />
                      : <FiCircle aria-hidden="true" className="text-xs" />}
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
          className="mt-6 flex flex-col gap-5"
        >

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">

            <p className="m-0 min-w-0 text-sm text-secondary">
              We sent a 6-digit code to{" "}
              <strong className="text-primary [overflow-wrap:anywhere]">{sentEmail || normalizedEmail}</strong>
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

          <Input
            label="Verification code"
            name="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            value={form.otp}
            error={fieldErrors.otp}
            onChange={handleChange}
            helperText="It can take a minute for the code to arrive. Check your spam folder too."
          />

          <Button
            type="submit"
            fullWidth
            loading={loading}
          >
            {loading
              ? "Creating Account..."
              : "Verify & Sign Up"}
          </Button>

          <div className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-secondary">

            <span>Didn't get it?</span>

            <Button
              variant="quiet"
              size="sm"
              loading={resending}
              disabled={secondsLeft > 0 || loading}
              onClick={handleResend}
            >
              {secondsLeft > 0
                ? `Resend code in ${secondsLeft}s`
                : resending
                  ? "Sending..."
                  : "Resend code"}
            </Button>

          </div>

        </form>
      )}


      <p className="mt-6 mb-0 text-center text-sm text-secondary">

        Already have an account?{" "}

        <Link
          to="/login"
          className="ag-focusable rounded-sm font-medium text-primary underline underline-offset-4"
        >
          Log in
        </Link>

      </p>

    </AuthLayout>
  );
};

export default Signup;
