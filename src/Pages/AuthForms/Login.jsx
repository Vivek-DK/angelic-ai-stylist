import React, {

  useContext,

  useState

} from "react";

// Legacy stylesheet stays imported (unchanged) until the CSS cleanup phase.
import "./Signup.css";

import {

  Link,

  Navigate,

  useNavigate

} from "react-router-dom";

import {

  toast

} from "react-toastify";

import {

  UserContext

} from "../../context/UserContext";

import {

  loginSchema

} from "../../validators/authValidator";

import AuthLayout from "../../Components/Auth/AuthLayout";

import PasswordField from "../../Components/Auth/PasswordField";

import {
  Button,
  Input
} from "../../Components/ui";


// Joi details → { field: firstMessage }
const toFieldErrors = (error) => {

  const errors = {};

  error.details.forEach((detail) => {

    const key = detail.path[0];

    if (!errors[key]) errors[key] = detail.message;
  });

  return errors;
};


const Login = () => {

  const navigate =
    useNavigate();

  const { login, user, loading: authLoading } =
    useContext(UserContext);

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [fieldErrors, setFieldErrors] =
    useState({});

  const [formError, setFormError] =
    useState("");


  const handleLogin =
    async (e) => {

      e.preventDefault();

      if (loading) return;

      setFormError("");

      const { error } =
        loginSchema.validate(

          {
            email:
              email.trim(),

            password
          },

          { abortEarly: false }
        );

      if (error) {

        setFieldErrors(toFieldErrors(error));

        return;
      }

      setFieldErrors({});

      try {

        setLoading(true);

        await login(

          email.trim()
            .toLowerCase(),

          password
        );

        toast.success(
          "Login successful!"
        );

        navigate("/dashboard", { replace: true });

      } catch (err) {

        const message =
          err?.message || "Login failed";

        // Email is kept so the user only has to retype the password.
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


  return (

    <AuthLayout>

      <p className="at-label">Log in</p>

      <h1 className="at-h1 at-auth-title">
        Welcome <em className="at-accent">back</em>
      </h1>

      <p className="at-body">
        Use the email and password for your Angelic account.
      </p>


      <form
        onSubmit={handleLogin}
        noValidate
        aria-label="Log in"
        className="at-auth-fields"
      >

        {formError && (

          <p
            role="alert"
            className="at-auth-alert"
          >
            {formError}
          </p>
        )}

        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={email}
          error={fieldErrors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: "" }));
          }}
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          error={fieldErrors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: "" }));
          }}
        />

        <Button
          type="submit"
          fullWidth
          loading={loading}
          className="at-auth-submit"
        >
          {loading
            ? "Logging in..."
            : "Log in"}
        </Button>

      </form>


      <p className="at-auth-switch">

        Don't have an account?{" "}

        <Link
          to="/signup"
          className="ag-focusable"
        >
          Sign up
        </Link>

      </p>

    </AuthLayout>
  );
};

export default Login;
