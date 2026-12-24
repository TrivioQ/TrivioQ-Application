/** Corner radii. The size follows the role: a card is rounder than the controls inside it. */
export const radius = {
  /** Tags and small count badges */
  tag: 7,
  /** Buttons, inputs and icon tiles */
  control: 10,
  /** Answer options, segmented tracks and notices */
  option: 12,
  /** Cards and dialogs */
  card: 18,
  /** Progress tracks */
  full: 9999,
} as const;
