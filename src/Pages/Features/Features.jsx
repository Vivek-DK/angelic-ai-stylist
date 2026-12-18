import React from 'react';
import './Features.css';
import { Link } from 'react-router-dom';
import { FaqAccordion, PaintChip, SAMPLE_SUIT, FACE_SHAPE_PATHS } from '../../Components/Atelier';

// What /stone actually measures (backend/python/main.py), in plain words.
const TONE_GROUPS = ['Fair', 'Light', 'Medium', 'Olive', 'Brown', 'Dark'];
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const PALETTE_SAMPLE = SAMPLE_SUIT.slice(0, 6);

const SCORES = [
  {
    name: 'Tone match',
    text: 'How closely your measured skin colour matches the nearest reference tone. 100% would be an exact match. It is not a measure of accuracy. If a single face is found but the match is too weak, we ask for a clearer photo instead of guessing.',
  },
  {
    name: 'Model confidence',
    text: 'How strongly the face-shape model favours its top shape over the others. It is not a measure of accuracy. When no shape is clearly ahead, you see the top two, for example “Mixed (Oval/Round)”.',
  },
];

const ALSO = [
  { title: 'Stylist chat', text: 'Ask what to wear for an occasion. The stylist can use your latest result as context.' },
  { title: 'Lookbook', text: 'Signed in, you can save a result with a name and find it again later.' },
  { title: 'Report', text: 'Open a saved result as a report, download it as a PDF or share its link.' },
];

const FEATURES_FAQ = [
  {
    q: 'What kind of photo works best?',
    a: 'One face, looking at the camera, in soft daylight, without heavy filters or make-up that changes your skin colour. Strong coloured light shifts the measured tone. If no face, several faces, or a weak match is found, you are asked for another photo.',
  },
  {
    q: 'Is my season exact?',
    a: 'No. Season and undertone come from a fixed mapping of the skin-tone label, so they are marked as an estimate. Treat them as a starting point and trust what you see in the mirror.',
  },
  {
    q: 'Which face shapes can it detect?',
    a: 'Heart, Oblong, Oval, Round and Square. Face-shape detection is experimental and can be wrong, which is why the result shows how strongly the model favours its choice.',
  },
  {
    q: 'What happens to my photo?',
    a: 'It is compressed in your browser, then sent for analysis. The analysis service deletes its temporary copy when it is done. The photo is only stored if you are signed in and choose to save the result to your lookbook.',
  },
  {
    q: 'Is Angelic free?',
    a: 'Yes, Angelic is absolutely free!',
  },
];

const Features = () => {
  return (
    <main className="at-how">
      {/* ---------- Intro ---------- */}
      <section className="at-how-hero" aria-labelledby="at-how-title">
        <p className="at-label">How it works</p>
        <h1 id="at-how-title" className="at-h1 at-how-hero__title">
          One photo, <em className="at-accent">three readings.</em>
        </h1>
        <p className="at-lead at-how-hero__lead">
          Angelic measures your skin tone, estimates your face shape and builds a palette
          from your tone. Here is what each part does, and how sure it is.
        </p>
        <div className="at-how-hero__actions">
          <Link to="/analysis" className="at-btn at-btn--primary">
            Analyse my photo <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      {/* ---------- What is measured ---------- */}
      <section className="at-how-section" aria-labelledby="at-how-measured">
        <h2 id="at-how-measured" className="at-h2">What is measured</h2>
        <div className="at-how-grid">
          <article className="at-card at-how-card at-how-card--tone">
            <span className="at-how-card__n" aria-hidden="true">1</span>
            <p className="at-label">Skin tone</p>
            <h3 className="at-h3 at-how-card__title">Your skin colour, measured</h3>
            <p className="at-body">
              We find your face and sample its skin colour. That colour is placed in a tone
              group by how light it is.
            </p>
            <ul className="at-how-tags" aria-label="Tone groups">
              {TONE_GROUPS.map((t) => <li key={t} className="at-chip">{t}</li>)}
            </ul>
            <div className="at-how-est">
              <p className="at-small">
                <span className="at-chip at-chip--est">Estimate</span>{' '}
                Undertone and season come from a fixed mapping of the tone label.
              </p>
              <ul className="at-how-tags" aria-label="Seasons">
                {SEASONS.map((s) => <li key={s} className="at-chip">{s}</li>)}
              </ul>
            </div>
          </article>

          <article className="at-card at-how-card at-how-card--shape">
            <span className="at-how-card__n" aria-hidden="true">2</span>
            <p className="at-label">Face shape</p>
            <h3 className="at-h3 at-how-card__title">Proportions, read by a model</h3>
            <p className="at-body">
              Face landmarks are located on your photo, and a trained model compares their
              proportions with five shapes. It is experimental and can be wrong.
            </p>
            <ul className="at-how-shapes">
              {Object.entries(FACE_SHAPE_PATHS).map(([name, d]) => (
                <li key={name}>
                  <svg viewBox="0 0 54 68" aria-hidden="true"><path d={d} /></svg>
                  {name}
                </li>
              ))}
            </ul>
          </article>

          <article className="at-card at-how-card at-how-card--palette">
            <span className="at-how-card__n" aria-hidden="true">3</span>
            <p className="at-label">Palette</p>
            <h3 className="at-h3 at-how-card__title">Colours from your tone</h3>
            <p className="at-body">
              Your tone group picks a set of colours to wear and a set to avoid. Each colour
              has a name and a hex code.
            </p>
            <div className="at-how-chips" aria-hidden="true">
              {PALETTE_SAMPLE.map((c, i) => (
                <PaintChip key={c.hex} name={c.name} hex={c.hex} showLabel={false} className="at-how-chips__chip" style={{ '--i': i }} />
              ))}
            </div>
            <p className="at-small">Sample shown: the Medium palette.</p>
          </article>
        </div>
      </section>

      {/* ---------- Scores ---------- */}
      <section className="at-how-band" aria-labelledby="at-how-scores">
        <div className="at-how-band__inner">
          <div>
            <p className="at-label">Scores</p>
            <h2 id="at-how-scores" className="at-h2 at-how-band__title">Scores in plain language</h2>
            <p className="at-body">
              Each result shows two scores. Neither is a promise that the result is right;
              they tell you how clear the reading was.
            </p>
          </div>
          <dl className="at-how-scores">
            {SCORES.map((s) => (
              <div key={s.name} className="at-how-score">
                <dt className="at-h3">{s.name}</dt>
                <dd className="at-body">{s.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------- Also included ---------- */}
      <section className="at-how-section" aria-labelledby="at-how-also">
        <h2 id="at-how-also" className="at-h2">Also included</h2>
        <ul className="at-how-also">
          {ALSO.map((a) => (
            <li key={a.title} className="at-card at-how-also__item">
              <h3 className="at-h3">{a.title}</h3>
              <p className="at-body">{a.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="at-how-section at-how-faq" aria-labelledby="at-how-faq-title">
        <div>
          <p className="at-label">FAQ</p>
          <h2 id="at-how-faq-title" className="at-h2 at-how-faq__title">Questions, <em className="at-accent">answered.</em></h2>
        </div>
        <FaqAccordion items={FEATURES_FAQ} idPrefix="how-faq" />
      </section>
    </main>
  );
};

export default Features;
