import React, {
  useContext,
  useState
} from "react";

// Legacy stylesheet stays imported: its .icon rule also styles the Features
// page until the CSS cleanup phase.
import "./Contact.css";

import "./AtContact.css";

import {
  Link
} from "react-router-dom";

import {
  FiSend
} from "react-icons/fi";

import {
  toast
} from "react-toastify";

import {
  UserContext
} from "../../context/UserContext";

import {
  Input
} from "../../Components/ui";


// Same endpoint, headers and body as before:
// POST {VITE_NODE_API_URL}/api/contact  { phone, message }  + Bearer token.
// The backend reads name and email from the token.
const Node_Url =
  import.meta.env.VITE_NODE_API_URL ||
  "http://localhost:5000";

// Display only: the limit the backend enforces after trimming
// (MESSAGE_MAX in backend/node/validators/contactValidator.js).
const MESSAGE_MAX = 2000;

const fallbackMessage = (status) => {

  if (status === 400) return "Please enter a message.";

  if (status === 401 || status === 403) return "Your session has expired. Please log in again.";

  return "Failed to send message. Please try again later.";
};


const Contact = () => {

  const { user, token } = useContext(UserContext);

  const [phone, setPhone] = useState("");

  const [message, setMessage] = useState("");

  const [messageError, setMessageError] = useState("");

  const [loading, setLoading] = useState(false);


  const handleSubmit = async (e) => {

    e.preventDefault();

    if (loading || !token) return;

    const trimmedPhone = phone.trim();

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {

      setMessageError("Message is required.");

      return;
    }

    setMessageError("");

    try {

      setLoading(true);

      const response = await fetch(`${Node_Url}/api/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          phone: trimmedPhone,
          message: trimmedMessage
        })
      });

      // Error responses may not be JSON (e.g. a proxy or server error page).
      let data = null;

      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok && data?.success) {

        toast.success("Message sent successfully!");

        setPhone("");

        setMessage("");

      } else {

        toast.error(data?.message || fallbackMessage(response.status));
      }

    } catch (error) {

      console.error(error);

      toast.error("Failed to send message");

    } finally {

      setLoading(false);
    }
  };


  const messageLength = message.trim().length;

  const overLimit = messageLength > MESSAGE_MAX;


  return (

    <section className="at-contact" aria-labelledby="at-contact-title">

      <div className="at-card at-contact__card">

        <p className="at-label">Contact</p>

        <h1 id="at-contact-title" className="at-h2 at-contact__title">
          Talk to <em className="at-accent">us</em>
        </h1>

        {token ? (

          <>

            <p className="at-body">
              Signed in as <strong className="at-contact__who">{user?.name || user?.email || "your account"}</strong>.
              {" "}We reply to your account email
              {user?.email ? <> (<span className="at-contact__email">{user.email}</span>)</> : null}.
            </p>

            <form
              className="at-contact__form"
              onSubmit={handleSubmit}
              noValidate
              aria-label="Contact form"
            >

              <Input
                label="Phone (optional)"
                type="tel"
                name="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
              />

              <Input
                label="Message"
                name="message"
                multiline
                rows={5}
                required
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (messageError) setMessageError("");
                }}
                error={messageError}
                helperText={`${messageLength} / ${MESSAGE_MAX}`}
                placeholder="Questions or feedback about Angelic…"
                className={`at-contact__message ${overLimit ? "at-contact__message--over" : ""}`}
              />

              <p className="at-small">Name and email come from your account.</p>

              <button
                type="submit"
                className="at-btn at-btn--primary at-contact__send"
                disabled={loading}
                aria-busy={loading || undefined}
              >
                <FiSend aria-hidden="true" />
                {loading ? "Sending..." : "Send message"}
              </button>

            </form>

          </>

        ) : (

          <div className="at-contact__guest">

            <p className="at-body">
              Questions or feedback about Angelic? Messages can be sent only
              from a signed-in account, because we reply to the email address
              on your account.
            </p>

            <div className="at-contact__guest-box">
              <span className="at-contact__guest-mark" aria-hidden="true"><i /></span>
              <div>
                <p className="at-contact__guest-title">Log in to send us a message</p>
                <p className="at-small">No account yet? Signing up takes a minute.</p>
              </div>
            </div>

            <div className="at-contact__guest-actions">
              <Link to="/login" className="at-btn at-btn--primary">Log in</Link>
              <Link to="/signup" className="at-btn at-btn--ghost">Create account</Link>
            </div>

          </div>
        )}

      </div>

    </section>
  );
};

export default Contact;
