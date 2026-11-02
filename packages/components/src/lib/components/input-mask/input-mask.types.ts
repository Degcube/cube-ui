/** Parsed mask: one entry per visible position (the `?` marker takes no position). */
export interface InputMaskDefinition {
  /** Regex per position; null for literal characters. */
  tests: (RegExp | null)[];
  length: number;
  /** Positions from this index on are optional (index of `?` in the mask, or `length` when there is none). */
  partialPosition: number;
  /** First editable position (-1 when the mask has no editable slots). */
  firstNonMaskPos: number;
  /** Last editable position that must be filled for the mask to be complete. */
  lastRequiredNonMaskPos: number;
  /** Buffer with every editable slot showing its slot character. */
  defaultBuffer: string[];
}
