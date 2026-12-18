import { FiBookOpen, FiClock, FiDroplet } from "react-icons/fi";

import { Logo, PaintChip, SAMPLE_SUIT } from "../Atelier";

import "./AuthLayout.css";


// Floating paint chips on the art panel: [palette name, left %, top %].
// Colours come from the sample palette (decorative only).
const FLOATERS = [
  ["Sapphire Blue", 56, 10],
  ["Ruby Red", 78, 24],
  ["Muted Lavender", 70, 62],
  ["Emerald Green", 60, 40],
  ["Terracotta", 84, 76],
  ["Rich Brown", 84, 48]
].map(([name, x, y], i) => ({
  ...SAMPLE_SUIT.find((c) => c.name === name),
  x,
  y,
  delay: -i * 1.4,
  tilt: (i % 2 ? 1 : -1) * (6 + i)
}));


// What an account gives you (true for the current app: analysis takes about
// 30 s, the try-on recolours the user's own clothes, saved results open as a
// report with PDF download).
const BENEFITS = [
  { icon: FiClock, title: "Your palette in about 30 seconds", text: "Skin tone, season and face shape from one photo." },
  { icon: FiDroplet, title: "Try colours on your own clothes", text: "Pick a shade and see it on you, texture kept." },
  { icon: FiBookOpen, title: "A private lookbook", text: "Save each result, reopen it as a report or PDF." }
];

// Sample strip for the mini palette card (decorative).
const STRIP = SAMPLE_SUIT.slice(0, 8);


// Shared frame for the Login and Signup pages (Atelier "AUTH" frame).
// Desktop: soft blush art panel on the left (benefits, sample palette card,
// drifting paint chips, quote), form on ivory on the right.
// Below 1024 px the art panel becomes a slim band above the form.
const AuthLayout = ({ children }) => (

  <section className="at-auth">

    {/* ---------- Art panel ---------- */}

    <div className="at-auth-art">

      <div className="at-auth-art__floaters" aria-hidden="true">
        {FLOATERS.map((chip) => (
          <PaintChip
            key={chip.name}
            name={chip.name}
            hex={chip.hex}
            className="at-auth-art__chip"
            style={{
              left: `${chip.x}%`,
              top: `${chip.y}%`,
              animationDelay: `${chip.delay}s`,
              rotate: `${chip.tilt}deg`
            }}
          />
        ))}
      </div>

      <Logo className="at-auth-art__logo" />

      <div className="at-auth-art__body">

        <p className="at-label">In your account</p>

        <ul className="at-auth-art__benefits">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <li key={benefit.title}>
                <span className="at-auth-art__icon" aria-hidden="true"><Icon /></span>
                <span>
                  <strong>{benefit.title}</strong>
                  {benefit.text}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="at-auth-art__sample" aria-hidden="true">
          <div className="at-auth-art__sample-row">
            <span className="at-label">Sample palette</span>
            <span className="at-auth-art__sample-meta">Medium · Autumn</span>
          </div>
          <div className="at-auth-art__strip">
            {STRIP.map((c) => <i key={c.hex} style={{ background: c.hex }} />)}
          </div>
        </div>

      </div>

      <div className="at-auth-art__copy">

        <blockquote className="at-auth-art__quote">
          “Your best colours were <em>always</em> yours.”
        </blockquote>

        <p className="at-auth-art__sub">
          Save every analysis to your private lookbook.
        </p>

      </div>

    </div>


    {/* ---------- Form ---------- */}

    <div className="at-auth-main">

      <div className="at-auth-form">
        {children}
      </div>

    </div>

  </section>
);

export default AuthLayout;
