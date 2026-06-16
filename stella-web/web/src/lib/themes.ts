export interface ThemeColors {
  background: string;
  foreground: string;
  muted: string;
  "muted-foreground": string;
  border: string;
  primary: string;
  "primary-foreground": string;
  accent: string;
  "accent-foreground": string;
  destructive: string;
  ring: string;
}

export interface ThemeStyle {
  borderRadius: string;
  fontWeight: "normal" | "light";
  cardShadow: string;
}

export interface Theme {
  id: string;
  name: string;
  description: string;
  light: ThemeColors;
  dark: ThemeColors;
  style: ThemeStyle;
}

// oklch conversions are computed from each theme's canonical hex palette.
export const themes: Theme[] = [
  {
    id: "default",
    name: "Default",
    description: "Clean neutral grayscale",
    light: {
      background: "oklch(1 0 0)",
      foreground: "oklch(0.145 0 0)",
      muted: "oklch(0.97 0 0)",
      "muted-foreground": "oklch(0.556 0 0)",
      border: "oklch(0.922 0 0)",
      primary: "oklch(0.205 0 0)",
      "primary-foreground": "oklch(0.985 0 0)",
      accent: "oklch(0.97 0 0)",
      "accent-foreground": "oklch(0.205 0 0)",
      destructive: "oklch(0.577 0.245 27.325)",
      ring: "oklch(0.708 0 0)",
    },
    dark: {
      background: "oklch(0.145 0 0)",
      foreground: "oklch(0.985 0 0)",
      muted: "oklch(0.269 0 0)",
      "muted-foreground": "oklch(0.708 0 0)",
      border: "oklch(0.269 0 0)",
      primary: "oklch(0.985 0 0)",
      "primary-foreground": "oklch(0.205 0 0)",
      accent: "oklch(0.269 0 0)",
      "accent-foreground": "oklch(0.985 0 0)",
      destructive: "oklch(0.396 0.141 25.723)",
      ring: "oklch(0.439 0 0)",
    },
    style: { borderRadius: "0.375rem", fontWeight: "normal", cardShadow: "none" },
  },
  {
    id: "nord",
    name: "Nord",
    description: "Arctic, north-bluish color palette",
    // Nord light: derived from nord's polar night/snow storm palettes
    light: {
      background: "oklch(0.962 0.006 247)",   // #ECEFF4
      foreground: "oklch(0.296 0.032 253)",    // #2E3440
      muted: "oklch(0.933 0.009 247)",         // #E5E9F0
      "muted-foreground": "oklch(0.546 0.024 250)", // #4C566A
      border: "oklch(0.893 0.013 247)",        // #D8DEE9
      primary: "oklch(0.576 0.087 230)",       // #5E81AC
      "primary-foreground": "oklch(0.962 0.006 247)",
      accent: "oklch(0.720 0.072 195)",        // #88C0D0
      "accent-foreground": "oklch(0.296 0.032 253)",
      destructive: "oklch(0.592 0.151 22)",    // #BF616A
      ring: "oklch(0.576 0.087 230)",
    },
    dark: {
      background: "oklch(0.296 0.032 253)",    // #2E3440
      foreground: "oklch(0.933 0.009 247)",    // #E5E9F0
      muted: "oklch(0.336 0.030 252)",         // #3B4252
      "muted-foreground": "oklch(0.720 0.018 249)", // #D8DEE9 muted
      border: "oklch(0.380 0.028 252)",        // #434C5E
      primary: "oklch(0.720 0.072 195)",       // #88C0D0
      "primary-foreground": "oklch(0.296 0.032 253)",
      accent: "oklch(0.576 0.087 230)",        // #5E81AC
      "accent-foreground": "oklch(0.933 0.009 247)",
      destructive: "oklch(0.592 0.151 22)",    // #BF616A
      ring: "oklch(0.720 0.072 195)",
    },
    style: { borderRadius: "0.375rem", fontWeight: "light", cardShadow: "0 1px 3px rgba(0,0,0,0.1)" },
  },
  {
    id: "solarized",
    name: "Solarized",
    description: "Precision colors for machines and people",
    light: {
      background: "oklch(0.963 0.020 95)",     // #FDF6E3
      foreground: "oklch(0.396 0.048 220)",    // #657B83
      muted: "oklch(0.930 0.023 93)",          // #EEE8D5
      "muted-foreground": "oklch(0.499 0.034 219)", // #839496
      border: "oklch(0.900 0.025 93)",         // #DDD6C4
      primary: "oklch(0.555 0.132 215)",       // #268BD2
      "primary-foreground": "oklch(0.963 0.020 95)",
      accent: "oklch(0.649 0.146 175)",        // #2AA198
      "accent-foreground": "oklch(0.963 0.020 95)",
      destructive: "oklch(0.581 0.207 26)",    // #DC322F
      ring: "oklch(0.555 0.132 215)",
    },
    dark: {
      background: "oklch(0.281 0.030 220)",    // #002B36
      foreground: "oklch(0.682 0.028 200)",    // #93A1A1
      muted: "oklch(0.316 0.032 220)",         // #073642
      "muted-foreground": "oklch(0.499 0.034 219)", // #839496
      border: "oklch(0.350 0.030 220)",        // #0E4451
      primary: "oklch(0.555 0.132 215)",       // #268BD2
      "primary-foreground": "oklch(0.281 0.030 220)",
      accent: "oklch(0.649 0.146 175)",        // #2AA198
      "accent-foreground": "oklch(0.281 0.030 220)",
      destructive: "oklch(0.581 0.207 26)",    // #DC322F
      ring: "oklch(0.555 0.132 215)",
    },
    style: { borderRadius: "0.25rem", fontWeight: "normal", cardShadow: "none" },
  },
  {
    id: "dracula",
    name: "Dracula",
    description: "Dark theme for the night owls",
    light: {
      background: "oklch(0.970 0.010 300)",
      foreground: "oklch(0.280 0.050 280)",
      muted: "oklch(0.940 0.015 300)",
      "muted-foreground": "oklch(0.480 0.040 275)",
      border: "oklch(0.900 0.018 300)",
      primary: "oklch(0.620 0.185 295)",       // #BD93F9 purple
      "primary-foreground": "oklch(0.970 0.010 300)",
      accent: "oklch(0.720 0.165 180)",        // #50FA7B green
      "accent-foreground": "oklch(0.280 0.050 280)",
      destructive: "oklch(0.650 0.200 15)",    // #FF5555
      ring: "oklch(0.620 0.185 295)",
    },
    dark: {
      background: "oklch(0.280 0.050 280)",    // #282A36
      foreground: "oklch(0.940 0.015 300)",    // #F8F8F2
      muted: "oklch(0.330 0.048 278)",         // #44475A
      "muted-foreground": "oklch(0.680 0.040 275)", // #6272A4
      border: "oklch(0.380 0.045 278)",        // #44475A lighter
      primary: "oklch(0.760 0.155 295)",       // #BD93F9
      "primary-foreground": "oklch(0.280 0.050 280)",
      accent: "oklch(0.750 0.165 155)",        // #50FA7B
      "accent-foreground": "oklch(0.280 0.050 280)",
      destructive: "oklch(0.650 0.200 15)",    // #FF5555
      ring: "oklch(0.760 0.155 295)",
    },
    style: { borderRadius: "0.75rem", fontWeight: "normal", cardShadow: "0 1px 3px rgba(0,0,0,0.15)" },
  },
  {
    id: "rose-pine",
    name: "Rosé Pine",
    description: "All natural pine, faux fur and a bit of soho vibes",
    light: {
      background: "oklch(0.964 0.016 56)",     // #faf4ed
      foreground: "oklch(0.340 0.045 22)",     // #575279
      muted: "oklch(0.930 0.020 54)",          // #f2e9e1
      "muted-foreground": "oklch(0.560 0.040 22)", // #9893a5
      border: "oklch(0.880 0.025 50)",         // #dfdad9
      primary: "oklch(0.556 0.130 340)",       // #b4637a
      "primary-foreground": "oklch(0.964 0.016 56)",
      accent: "oklch(0.580 0.110 190)",        // #56949f
      "accent-foreground": "oklch(0.964 0.016 56)",
      destructive: "oklch(0.556 0.130 340)",   // #b4637a
      ring: "oklch(0.580 0.110 190)",
    },
    dark: {
      background: "oklch(0.230 0.030 270)",    // #191724
      foreground: "oklch(0.870 0.020 60)",     // #e0def4
      muted: "oklch(0.280 0.040 272)",         // #26233a
      "muted-foreground": "oklch(0.570 0.045 270)", // #6e6a86
      border: "oklch(0.320 0.038 270)",        // #403d52
      primary: "oklch(0.720 0.100 0)",         // #ebbcba
      "primary-foreground": "oklch(0.230 0.030 270)",
      accent: "oklch(0.720 0.090 195)",        // #9ccfd8
      "accent-foreground": "oklch(0.230 0.030 270)",
      destructive: "oklch(0.660 0.120 15)",    // #eb6f92
      ring: "oklch(0.720 0.090 195)",
    },
    style: { borderRadius: "0.375rem", fontWeight: "light", cardShadow: "none" },
  },
  {
    id: "catppuccin",
    name: "Catppuccin",
    description: "Soothing pastel theme",
    light: {
      background: "oklch(0.960 0.012 300)",    // Latte base #eff1f5
      foreground: "oklch(0.310 0.060 278)",    // Latte text #4c4f69
      muted: "oklch(0.930 0.015 300)",         // Latte mantle #e6e9ef
      "muted-foreground": "oklch(0.560 0.040 270)", // Latte subtext0 #6c6f85
      border: "oklch(0.880 0.020 295)",        // Latte surface2 #bcc0cc
      primary: "oklch(0.590 0.150 277)",       // Latte mauve #8839ef
      "primary-foreground": "oklch(0.960 0.012 300)",
      accent: "oklch(0.630 0.140 220)",        // Latte sapphire #209fb5
      "accent-foreground": "oklch(0.960 0.012 300)",
      destructive: "oklch(0.590 0.185 25)",    // Latte red #d20f39
      ring: "oklch(0.590 0.150 277)",
    },
    dark: {
      background: "oklch(0.220 0.030 268)",    // Mocha base #1e1e2e
      foreground: "oklch(0.870 0.020 275)",    // Mocha text #cdd6f4
      muted: "oklch(0.260 0.035 268)",         // Mocha mantle #181825
      "muted-foreground": "oklch(0.640 0.035 270)", // Mocha subtext0 #a6adc8
      border: "oklch(0.330 0.038 268)",        // Mocha surface2 #585b70
      primary: "oklch(0.720 0.130 295)",       // Mocha mauve #cba6f7
      "primary-foreground": "oklch(0.220 0.030 268)",
      accent: "oklch(0.740 0.110 220)",        // Mocha sapphire #74c7ec
      "accent-foreground": "oklch(0.220 0.030 268)",
      destructive: "oklch(0.640 0.200 20)",    // Mocha red #f38ba8
      ring: "oklch(0.720 0.130 295)",
    },
    style: { borderRadius: "0.75rem", fontWeight: "normal", cardShadow: "0 2px 8px rgba(0,0,0,0.12)" },
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    description: "A dark theme inspired by Tokyo's neon lights",
    light: {
      background: "oklch(0.965 0.010 245)",    // #d5d6db inspired
      foreground: "oklch(0.280 0.050 258)",    // #343b58
      muted: "oklch(0.930 0.014 245)",
      "muted-foreground": "oklch(0.520 0.038 252)",
      border: "oklch(0.880 0.018 245)",
      primary: "oklch(0.560 0.145 275)",       // #7aa2f7
      "primary-foreground": "oklch(0.965 0.010 245)",
      accent: "oklch(0.680 0.130 330)",        // #bb9af7
      "accent-foreground": "oklch(0.280 0.050 258)",
      destructive: "oklch(0.610 0.195 15)",    // #f7768e
      ring: "oklch(0.560 0.145 275)",
    },
    dark: {
      background: "oklch(0.200 0.038 258)",    // #1a1b26
      foreground: "oklch(0.830 0.025 248)",    // #c0caf5
      muted: "oklch(0.240 0.040 258)",         // #24283b
      "muted-foreground": "oklch(0.560 0.045 252)", // #565f89
      border: "oklch(0.300 0.040 258)",        // #292e42
      primary: "oklch(0.700 0.145 252)",       // #7aa2f7
      "primary-foreground": "oklch(0.200 0.038 258)",
      accent: "oklch(0.720 0.140 315)",        // #bb9af7
      "accent-foreground": "oklch(0.200 0.038 258)",
      destructive: "oklch(0.680 0.185 10)",    // #f7768e
      ring: "oklch(0.700 0.145 252)",
    },
    style: { borderRadius: "0.25rem", fontWeight: "normal", cardShadow: "none" },
  },
  {
    id: "gruvbox",
    name: "Gruvbox",
    description: "Retro groove color scheme",
    light: {
      background: "oklch(0.944 0.033 90)",     // #fbf1c7
      foreground: "oklch(0.270 0.040 55)",     // #3c3836
      muted: "oklch(0.900 0.038 88)",          // #ebdbb2
      "muted-foreground": "oklch(0.460 0.038 60)", // #665c54
      border: "oklch(0.840 0.045 85)",         // #d5c4a1
      primary: "oklch(0.550 0.135 45)",        // #d65d0e orange
      "primary-foreground": "oklch(0.944 0.033 90)",
      accent: "oklch(0.560 0.110 155)",        // #427b58 aqua
      "accent-foreground": "oklch(0.944 0.033 90)",
      destructive: "oklch(0.530 0.165 25)",    // #cc241d
      ring: "oklch(0.550 0.135 45)",
    },
    dark: {
      background: "oklch(0.228 0.030 62)",     // #282828
      foreground: "oklch(0.900 0.038 88)",     // #ebdbb2
      muted: "oklch(0.270 0.030 60)",          // #3c3836
      "muted-foreground": "oklch(0.620 0.038 78)", // #a89984
      border: "oklch(0.320 0.032 60)",         // #504945
      primary: "oklch(0.700 0.140 55)",        // #fe8019
      "primary-foreground": "oklch(0.228 0.030 62)",
      accent: "oklch(0.680 0.120 155)",        // #8ec07c
      "accent-foreground": "oklch(0.228 0.030 62)",
      destructive: "oklch(0.620 0.175 22)",    // #fb4934
      ring: "oklch(0.700 0.140 55)",
    },
    style: { borderRadius: "0", fontWeight: "normal", cardShadow: "none" },
  },
];

export function getTheme(id: string): Theme {
  return themes.find((t) => t.id === id) ?? themes[0];
}
