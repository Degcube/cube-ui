export type KeyFilterPattern = "int" | "pint" | "num" | "pnum" | "money" | "hex" | "email" | "alpha" | "alphanum";

export interface KeyFilterError {
  /** The preset name or the source of the custom RegExp. */
  pattern: string;
  actualValue: string;
}
