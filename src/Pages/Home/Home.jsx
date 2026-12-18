import React, { useEffect, useRef, useState } from 'react';
import './Home.css';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import modelImg from '../../assets/model.jpg';
import { PaintChip, SAMPLE_SUIT, FACE_SHAPE_PATHS, FaqAccordion } from '../../Components/Atelier';
// Smooth scrolling (Lenis) now lives in src/hooks/useLenis.js, called once in App.

// Colours the hero's colour block cycles through (sample Medium palette).
const HERO_COLOURS = [0, 1, 6, 2, 5, 10, 7].map((i) => SAMPLE_SUIT[i]);
const RING_CHIPS = SAMPLE_SUIT.slice(0, 10);
const STRIP = SAMPLE_SUIT.slice(0, 8);
const FAN = SAMPLE_SUIT.slice(0, 7);
const CTA_CHIPS = ['#0F52BA', '#50C878', '#E0115F', '#E2725B'];

const STEPS = [
  { title: 'Upload a clear photo', text: 'Face the camera in soft daylight. It is compressed in your browser before it is sent.' },
  { title: 'We read tone and shape', text: 'Skin tone, undertone, season and face shape, each with a plain-language score.' },
  { title: 'Wear your palette', text: 'Colours to wear and to avoid, a report to keep, and a stylist to ask.' },
];

// Existing Home FAQ content, kept as it was.
const HOME_FAQ = [
  { q: 'Is Angelic free?', a: 'Yes, Angelic is absolutely free!' },
  { q: 'Does Angelic provide color palette for all skin types?', a: 'Yes, our AI supports all skin tones and undertones to generate accurate palettes.' },
  { q: 'Does my dressing sense improve with this?', a: "Definitely! You'll discover the colors that suit you best and shop more confidently." },
  { q: 'Is it only limited to dressing color palette?', a: 'No! Angelic also recommends accessories based on your face shape.' },
];

const STAGE_LABEL =
  'Sample analysis on a model photo: skin tone Medium, face shape Oval, season Autumn, with a ring of palette colours.';

const Home = () => {
  const reduceMotion = useReducedMotion();
  const [colourIndex, setColourIndex] = useState(0);
  const tiltRef = useRef(null);

  // Colour block and "Trying on" pill cycle every 2.6 s (paused for reduced motion).
  useEffect(() => {
    if (reduceMotion) return undefined;
    const id = setInterval(() => {
      setColourIndex((k) => (k + 1) % HERO_COLOURS.length);
    }, 2600);
    return () => clearInterval(id);
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion && tiltRef.current) tiltRef.current.style.transform = '';
  }, [reduceMotion]);

  // Cursor parallax on the hero stage (mouse only, not for reduced motion).
  const handleStageMove = (e) => {
    if (reduceMotion || e.pointerType !== 'mouse' || !tiltRef.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    tiltRef.current.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 10}deg)`;
  };

  const handleStageLeave = () => {
    if (tiltRef.current) tiltRef.current.style.transform = '';
  };

  const current = HERO_COLOURS[colourIndex];

  return (
    <main className="at-home" data-lenis-root>
      {/* ---------- Hero ---------- */}
      <section className="at-home-hero" aria-labelledby="at-home-title">
        <div className="at-home-hero__copy">
          <p className="at-label">Personal colour studio</p>
          <h1 id="at-home-title" className="at-display at-home-hero__title">
            Wear the colours<br /><em className="at-accent">made for you.</em>
          </h1>
          <p className="at-lead at-home-hero__lead">
            Upload one photo. Angelic reads your skin tone and face shape, builds your
            personal palette, and a stylist answers anything you want to wear next.
          </p>
          <div className="at-home-hero__actions">
            <Link to="/analysis" className="at-btn at-btn--primary">
              Analyse my photo <span aria-hidden="true">→</span>
            </Link>
            <Link to="/features" className="at-btn at-btn--ghost">See how it works</Link>
          </div>
          <ul className="at-home-trust">
            <li>About 30 seconds</li>
            <li>Photo compressed in your browser</li>
            <li>Free</li>
          </ul>
        </div>

        <div
          className="at-home-stage"
          role="img"
          aria-label={STAGE_LABEL}
          onPointerMove={handleStageMove}
          onPointerLeave={handleStageLeave}
        >
          <div className="at-home-stage__inner">
            <div className="at-home-tilt" ref={tiltRef} style={{ '--at-home-drape': current.hex }}>
              <div className="at-home-cblock" />
              <div className="at-home-model">
                <img src={modelImg} alt="" width="900" height="1350" />
              </div>
              <div className="at-home-ring">
                {RING_CHIPS.map((c, i) => (
                  <PaintChip
                    key={c.hex}
                    name={c.name}
                    hex={c.hex}
                    className="at-home-ring__chip"
                    style={{ transform: `rotateY(${(i * 360) / RING_CHIPS.length}deg) translateZ(250px)` }}
                  />
                ))}
              </div>
              <div className="at-home-fcard at-home-fresult">
                <p className="at-label at-home-fresult__label">Sample analysis</p>
                <div className="at-home-fresult__row"><span>Skin tone</span><b>Medium</b></div>
                <div className="at-home-fresult__row"><span>Face shape</span><b>Oval</b></div>
                <div className="at-home-fresult__row"><span>Season</span><b>Autumn</b></div>
                <div className="at-home-fresult__strip">
                  {STRIP.map((c) => <i key={c.hex} style={{ background: c.hex }} />)}
                </div>
              </div>
              <div className="at-home-fcard at-home-fdrape">
                <i className="at-home-fdrape__dot" />
                <div>
                  <span>{current.name}</span>
                  <small>Trying on</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Three steps ---------- */}
      <section className="at-home-band" aria-label="How Angelic works">
        <ol className="at-home-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="at-home-step">
              <span className="at-home-step__n" aria-hidden="true">{i + 1}</span>
              <h2 className="at-h3 at-home-step__title">{s.title}</h2>
              <p className="at-body">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Bento ---------- */}
      <section className="at-home-bento" aria-label="What you get">
        <article className="at-card at-home-bcard at-home-pal">
          <p className="at-label">Your palette</p>
          <h3 className="at-home-bcard__title">A palette chosen<br />for your skin.</h3>
          <p className="at-body">Hover to fan them out. Each shade is named and coded, ready for shopping.</p>
          <div className="at-home-fan" aria-hidden="true">
            {FAN.map((c, i) => (
              <PaintChip key={c.hex} name={c.name} hex={c.hex} className="at-home-fan__chip" style={{ '--i': i }} />
            ))}
          </div>
        </article>

        <article className="at-card at-home-bcard">
          <p className="at-label">Face shape</p>
          <h3 className="at-home-bcard__title">Shape-aware styling</h3>
          <p className="at-body">Necklines, frames and cuts that balance your features.</p>
          <ul className="at-home-shapes">
            {Object.entries(FACE_SHAPE_PATHS).map(([name, d]) => (
              <li key={name} className={name === 'Oval' ? 'is-on' : ''}>
                <svg viewBox="0 0 54 68" role="img" aria-label={name === 'Oval' ? 'Oval (sample result)' : name}>
                  <path d={d} />
                </svg>
              </li>
            ))}
          </ul>
        </article>

        <article className="at-card at-home-bcard">
          <p className="at-label">Stylist</p>
          <h3 className="at-home-bcard__title">Ask your stylist</h3>
          <div className="at-home-minichat">
            <p className="at-home-minichat__u"><span className="ag-visually-hidden">You: </span>Wedding guest, evening?</p>
            <p className="at-home-minichat__a"><span className="ag-visually-hidden">Stylist: </span>Sapphire or ruby, with a rich-brown belt and shoes.</p>
          </div>
        </article>

        <article className="at-card at-home-bcard at-home-look">
          <p className="at-label">Lookbook</p>
          <h3 className="at-home-bcard__title">Every analysis, saved as a lookbook page</h3>
          <p className="at-body">Name it, share the link, download a PDF. Your history stays private to your account.</p>
        </article>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="at-home-cta" aria-labelledby="at-home-cta-title">
        <div className="at-home-cta__chips" aria-hidden="true">
          {CTA_CHIPS.map((hex) => <i key={hex} style={{ background: hex }} />)}
        </div>
        <div className="at-home-cta__text">
          <h2 id="at-home-cta-title" className="at-h2">Find your colours today</h2>
          <p>One photo. About thirty seconds.</p>
        </div>
        <Link to="/analysis" className="at-btn at-btn--light at-home-cta__btn">
          Start analysis <span aria-hidden="true">→</span>
        </Link>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="at-home-faq" aria-labelledby="at-home-faq-title">
        <div className="at-home-faq__intro">
          <p className="at-label">FAQ</p>
          <h2 id="at-home-faq-title" className="at-h2">Questions, <em className="at-accent">answered.</em></h2>
          <p className="at-body">
            More on what is measured in <Link to="/features" className="at-home-link">How it works</Link>.
          </p>
        </div>
        <FaqAccordion items={HOME_FAQ} idPrefix="home-faq" />
      </section>
    </main>
  );
};

export default Home;
