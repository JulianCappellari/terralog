import { z } from "zod";

export const STAMP_INKS = { forest: "#12604f", navy: "#294a80", plum: "#713b70", brick: "#963e31", ochre: "#865614", slate: "#43525d" } as const;
export const STAMP_SHAPES = ["round", "frame", "octagon"] as const;
export const STAMP_MOTIFS = ["compass", "pin", "mountain", "sun"] as const;

export const stampStyleSchema = z.object({
  ink: z.enum(["forest", "navy", "plum", "brick", "ochre", "slate"]),
  shape: z.enum(STAMP_SHAPES),
  motif: z.enum(STAMP_MOTIFS),
  caption: z.string().trim().max(32).regex(/^[^\x00-\x1f]*$/),
});
export const passportStylesSchema = z.record(z.string().regex(/^[A-Z]{2}$/), stampStyleSchema);
export const PASSPORT_STYLES_SETTING = "passportStyles";
export type StampStyle = z.infer<typeof stampStyleSchema>;
export type PassportStyles = z.infer<typeof passportStylesSchema>;

const inks = Object.keys(STAMP_INKS) as StampStyle["ink"][];

export function defaultStampStyle(iso2: string): StampStyle {
  let hash = 2166136261;
  for (const letter of iso2) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  const id = hash >>> 0;
  return { ink: inks[id % inks.length], shape: STAMP_SHAPES[(id >>> 8) % STAMP_SHAPES.length], motif: STAMP_MOTIFS[(id >>> 16) % STAMP_MOTIFS.length], caption: "" };
}
