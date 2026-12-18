import { useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';

import './FaqAccordion.css';

// Accessible accordion (buttons with aria-expanded / aria-controls).
// Shared by Home and How it works. Animates height and opacity; follows reduced motion.
const FaqAccordion = ({ items, idPrefix = 'faq' }) => {
  const [activeIndex, setActiveIndex] = useState(null);

  const toggle = (index) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="at-faq">
        {items.map((item, i) => {
          const open = activeIndex === i;
          const buttonId = `${idPrefix}-q-${i}`;
          const panelId = `${idPrefix}-a-${i}`;
          return (
            <div key={item.q} className={`at-faq__item${open ? ' is-open' : ''}`}>
              <h3 className="at-faq__heading">
                <button
                  type="button"
                  id={buttonId}
                  className="at-faq__toggle"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => toggle(i)}
                >
                  <span>{item.q}</span>
                  <span className="at-faq__icon" aria-hidden="true" />
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="at-faq__panel"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <p className="at-body">{item.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </MotionConfig>
  );
};

export default FaqAccordion;
