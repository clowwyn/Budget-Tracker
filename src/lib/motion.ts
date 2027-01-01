import type { Transition, Variants } from 'motion/react';

/**
 * Motion primitives shared by every animated surface. Quick springs, soft
 * settle, almost no bounce — the same feel as the other two web apps.
 */

/** Snappy spring for controls and small elements moving into place. */
export const iosSpring: Transition = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 };

/** Softer spring for larger surfaces (dialogs, sheets, cards). */
export const iosSheetSpring: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 34,
  mass: 0.95,
};

/** Slightly bouncier spring for playful reveals (chips, list rows, badges). */
export const iosPopSpring: Transition = { type: 'spring', stiffness: 520, damping: 28, mass: 0.7 };

/** UIKit's standard sheet / navigation timing curve. */
export const iosEase: [number, number, number, number] = [0.32, 0.72, 0, 1];

/** Fade + rise for page sections entering after navigation. */
export const pageVariants: Variants = {
  enter: { opacity: 0, y: 10 },
  center: { opacity: 1, y: 0, transition: iosSheetSpring },
  exit: { opacity: 0, y: -6, transition: { duration: 0.12, ease: iosEase } },
};

/** Staggered list container. */
export const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.03 } },
};

export const listItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: iosSpring },
};
