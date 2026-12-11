import { interpolateColors } from "remotion";

/** Colour keys the room illustration understands. */
export type Palette = {
  wallTop: string;
  wallBottom: string;
  floorTop: string;
  floorBottom: string;
  windowTop: string;
  windowBottom: string;
  glow: string;
  sofa: string;
  sofaDark: string;
  sofaLight: string;
  rug: string;
  rugEdge: string;
  wood: string;
  woodDark: string;
  plant: string;
  plantDark: string;
  frame: string;
  art1: string;
  art2: string;
  curtain: string;
  box: string;
};

export const PALETTES: Record<string, Palette> = {
  empty: {
    wallTop: "#1B2231",
    wallBottom: "#242D3F",
    floorTop: "#171C28",
    floorBottom: "#0D111A",
    windowTop: "#22344F",
    windowBottom: "#0B1422",
    glow: "#8FB4D8",
    sofa: "#2A3344",
    sofaDark: "#1F2634",
    sofaLight: "#38445A",
    rug: "#1E2634",
    rugEdge: "#2B3546",
    wood: "#3A4354",
    woodDark: "#29303D",
    plant: "#2C4438",
    plantDark: "#1E322A",
    frame: "#2A3242",
    art1: "#34445C",
    art2: "#43536B",
    curtain: "#AFC4D8",
    box: "#6B5744",
  },
  boho: {
    wallTop: "#EAD8C4",
    wallBottom: "#D8BCA2",
    floorTop: "#B37C55",
    floorBottom: "#8A5A3C",
    windowTop: "#FFD9A8",
    windowBottom: "#F2A65A",
    glow: "#FFC37A",
    sofa: "#C97B5A",
    sofaDark: "#A85E43",
    sofaLight: "#E0A184",
    rug: "#D9A98C",
    rugEdge: "#C08E70",
    wood: "#8A5A3C",
    woodDark: "#6E4429",
    plant: "#4F7A57",
    plantDark: "#3B5F43",
    frame: "#8A5A3C",
    art1: "#E8C9A8",
    art2: "#7C9A72",
    curtain: "#F6E7D6",
    box: "#B08A63",
  },
  modern: {
    wallTop: "#EDEBE6",
    wallBottom: "#D6D2CB",
    floorTop: "#A39A8E",
    floorBottom: "#7A7167",
    windowTop: "#CFE0EE",
    windowBottom: "#8FB2CC",
    glow: "#D9C7A8",
    sofa: "#4B5159",
    sofaDark: "#363B42",
    sofaLight: "#626A74",
    rug: "#C3BDB3",
    rugEdge: "#A8A198",
    wood: "#6F5B45",
    woodDark: "#55452F",
    plant: "#5C7A5E",
    plantDark: "#44604A",
    frame: "#3E3E40",
    art1: "#C2A878",
    art2: "#8FA0AE",
    curtain: "#F2F2F0",
    box: "#9A8F80",
  },
  coastal: {
    wallTop: "#EDF5F8",
    wallBottom: "#D3E5ED",
    floorTop: "#DCC7A8",
    floorBottom: "#BE9F78",
    windowTop: "#CDEBF7",
    windowBottom: "#85C1DC",
    glow: "#FFE2B8",
    sofa: "#F5F0E7",
    sofaDark: "#D9CFC0",
    sofaLight: "#FFFDF8",
    rug: "#E7DCCA",
    rugEdge: "#CFC1AA",
    wood: "#C9A87C",
    woodDark: "#A8875D",
    plant: "#6E9A7A",
    plantDark: "#527A5E",
    frame: "#F7F3EA",
    art1: "#8FB9C9",
    art2: "#E8B98A",
    curtain: "#FFFFFF",
    box: "#C8B08F",
  },
  midcentury: {
    wallTop: "#E8D8BF",
    wallBottom: "#CFB08A",
    floorTop: "#95603F",
    floorBottom: "#6B3F28",
    windowTop: "#F6CC8A",
    windowBottom: "#DB9550",
    glow: "#FFB86B",
    sofa: "#2F6F6A",
    sofaDark: "#245350",
    sofaLight: "#4C8C86",
    rug: "#C98F5A",
    rugEdge: "#A9713F",
    wood: "#6B4327",
    woodDark: "#4E2F1B",
    plant: "#4E6B4A",
    plantDark: "#3A5238",
    frame: "#6B4327",
    art1: "#E0A45E",
    art2: "#2F6F6A",
    curtain: "#F3E3C8",
    box: "#A87A4E",
  },
};

/** Linear colour interpolation between two presets. */
export function mixPalettes(a: Palette, b: Palette, progress: number): Palette {
  const out = {} as Palette;
  for (const key of Object.keys(a) as (keyof Palette)[]) {
    out[key] = interpolateColors(progress, [0, 1], [a[key], b[key]]);
  }
  return out;
}
