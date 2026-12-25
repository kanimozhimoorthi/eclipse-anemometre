/**
 * Eclipse Anemometer — Deterministic Campaign Level Definitions
 * Each level introduces distinct geometry, wind physics, tide schedules, eclipse optics, and objectives.
 */

export const LEVELS = [
  {
    id: 1,
    code: 'LEVEL 01',
    title: 'First Light',
    difficulty: 'Easy',
    theme: 'Beginner Observatory Balcony',
    skyTint: 'morning',
    starsReward: 1,
    timeLimit: 120,
    stabilizationCharges: 2,
    objectiveText: 'Match both towers to their target wind speeds and hold steady for 4 seconds.',
    tutorialHint: 'Click a tower, then use A / D or the Wind Sensitivity slider to bring its gauge into the green band.',
    starThresholds: { twoStars: 1100, threeStars: 1550 },
    completion: {
      holdDuration: 4.0,
      requiredTideCycles: 0,
      requiredEclipsePasses: 0,
      minAvgStability: 0,
    },
    wind: {
      baseSpeed: 42,
      ebbDirectionRad: 0,
      floodDirectionRad: Math.PI,
      ebbIntensity: 1.0,
      floodIntensity: 1.0,
      gustAmplitude: 1.2,
      gustFrequency: 0.45,
      spatialGradient: 0.0,
      initialPhase: 'ebb',
    },
    tide: {
      enabled: false,
      ebbDuration: 30,
      floodDuration: 30,
      transitionDuration: 4.0,
      initialPhase: 'ebb',
    },
    eclipse: {
      enabled: false,
      zones: [],
    },
    towers: [
      {
        id: 1,
        label: 'T-01 WEST',
        x: 430,
        y: 475,
        mastHeight: 82,
        targetSpeed: 44,
        tolerance: 6,
        baseExposure: 1.0,
        sensitivity: 0.72,
        vaneAngle: 0,
        resistance: 0.15,
        stabilityEnabled: false,
      },
      {
        id: 2,
        label: 'T-02 EAST',
        x: 850,
        y: 475,
        mastHeight: 82,
        targetSpeed: 50,
        tolerance: 6,
        baseExposure: 0.96,
        sensitivity: 0.78,
        vaneAngle: 0,
        resistance: 0.15,
        stabilityEnabled: false,
      },
    ],
    connections: [
      { id: 1, from: 1, to: 2, weight: 0.2, bidirectional: true },
    ],
  },
];

export function getLevelById(id) {
  return LEVELS.find((lvl) => lvl.id === Number(id)) || null;
}
