// Versioned ranking configuration. Numbers here are design assumptions, not validated fit rules.
export const RULE_VERSION = 'fitscan-rank/2.0.0';

export const PROFILES = {
  // Deterministic demo-only profile from the spec: ±20 mm flat width, ±40 mm length, score = 2|dW| + |dL| (mm).
  demo: {
    id: 'demo', label: 'Demo profile', assumption: true,
    tolerance: { flatChest: 20, length: 40 }, weight: { flatChest: 2, length: 1 }, normalise: 'mm', compareWithin: 10,
    useMerchantTolerance: false
  },
  // Default for real charts: merchant tolerance when the chart has one, otherwise these assumed values.
  standard: {
    id: 'standard', label: 'Standard (assumed tolerances)', assumption: true,
    tolerance: { flatChest: 15, length: 30 }, weight: { flatChest: 2, length: 1 }, normalise: 'tolerance', compareWithin: 0.5,
    useMerchantTolerance: true
  }
};

// Total ease presets (mm around the chest). Assumptions until calibrated; shown as such in the UI.
export const EASE_PRESETS = {
  close: { minMm: 40, maxMm: 80 },
  regular: { minMm: 80, maxMm: 140 },
  relaxed: { minMm: 140, maxMm: 220 },
  growing: { minMm: 140, maxMm: 240 }
};
