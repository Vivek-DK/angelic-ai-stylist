import React, {
  useContext,
  useState
} from "react";

// Legacy stylesheet stays imported: its .icon rule also styles the Features
// page until the CSS cleanup phase.
import "./Contact.css";

import {
  Link
} from "react-router-dom";

import {
  FiMail,
  FiSend
} from "react-icons/fi";

import {
  toast
} from "react-toastify";

import {
  UserContext
} from "../../context/UserContext";

import {
  Button,
  Card,
  Input
} from "../../Components/ui";


// Same endpoint, headers and body as before:
// POST {VITE_NODE_API_URL}/api/contact  { phone, message }  + Bearer token.
// The backend reads name and email from the token.
const Node_Url =
  import.meta.env.VITE_NODE_API_URL ||
  "http://localhost:5000";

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


  return (

    // pb-32 keeps the last controls clear of the floating chat launcher.
    <section className="bg-background px-4 pt-10 pb-32 font-body text-primary md:px-8">

      <div className="mx-auto max-w-[720px]">

        <header>

          <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
            Contact
          </p>

          <h1 className="mt-3 mb-0 font-editorial text-4xl leading-tight font-medium md:text-5xl">
            Contact Us
          </h1>

          <p className="mt-3 mb-0 max-w-[60ch] text-base text-secondary">
            Questions or feedback about Angelic? Send us a message and we'll
            reply to the email address on your account.
          </p>

        </header>


        {token ? (

          <Card padding="lg" className="mt-8">

            <form onSubmit={handleSubmit} noValidate aria-label="Contact form">

              <div className="grid gap-5 md:grid-cols-2">

                <Input
                  label="Name"
                  value={user?.name || ""}
                  disabled
                />

                <Input
                  label="Email"
                  type="email"
                  value={user?.email || ""}
                  disabled
                />

                <Input
                  label="Phone"
                  type="tel"
                  name="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  helperText="Optional."
                  autoComplete="tel"
                  className="md:col-span-2"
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
                  className="md:col-span-2"
                />

              </div>

              <p className="mt-4 mb-0 text-xs text-secondary">
                Name and email come from your account.
              </p>

              <div className="mt-6 flex justify-end">
                <Button type="submit" loading={loading} leadingIcon={<FiSend />}>
                  {loading ? "Sending..." : "Send Message"}
                </Button>
              </div>

            </form>

          </Card>

        ) : (

          <Card tone="muted" padding="lg" className="mt-8">

            <div className="flex flex-col items-start gap-4">

              <span
                aria-hidden="true"
                className="inline-flex size-12 items-center justify-center rounded-pill bg-surface text-xl"
              >
                <FiMail />
              </span>

              <div>
                <h2 className="m-0 font-editorial text-2xl leading-tight font-medium">
                  Log in to send us a message
                </h2>
                <p className="mt-2 mb-0 text-sm text-secondary">
                  We use your account details so we can reply to you.
                </p>
              </div>

              <Link
                to="/login"
                className="ag-focusable inline-flex min-h-11 items-center justify-center rounded-pill bg-accent px-6 text-sm font-medium text-on-accent no-underline transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
              >
                Log in
              </Link>

            </div>

          </Card>
        )}

      </div>

    </section>
  );
};

export default Contact;
