export type PathId = 'cbse' | 'icse' | 'faculty';

type LearningPath = {
  label: string;
  short: string;
  intro: string;
  goal: string;
  calculation: string;
  task: string;
};

export const paths: Record<PathId, LearningPath> = {
  cbse: {
    label: 'Grade 9 · CBSE Standard',
    short: 'CBSE Grade 9',
    intro: 'Lift a cart, then pull it steadily up two slopes to the same height.',
    goal: 'Use spring-balance readings to show how a ramp trades force for distance.',
    calculation: 'Ideal MA = ramp length ÷ rise. Measured MA = load ÷ measured effort.',
    task: 'In the NCERT-inspired ramp investigation, record the cart’s weight and the steady effort on each slope. Explain how the travel distance changes.',
  },
  icse: {
    label: 'Grade 10 · ICSE Transfer',
    short: 'ICSE Grade 10',
    intro: 'Apply the machine principles used for ICSE levers and pulleys to a ramp.',
    goal: 'Calculate work, mechanical advantage, velocity ratio and efficiency from measurements.',
    calculation: 'η = output work ÷ input work = (P × h) ÷ (F × L) = MA ÷ VR.',
    task: 'A 60 N crate rises 0.30 m along a 1.20 m ramp. Measure its steady effort on a medium surface, then calculate MA, VR and efficiency.',
  },
  faculty: {
    label: 'Advanced & Faculty',
    short: 'Advanced & Faculty',
    intro: 'Resolve the forces, test when a resting crate slips and account for its energy.',
    goal: 'Use a force diagram and motion data to distinguish steady pulling from unforced sliding.',
    calculation: 'For an uphill pull, F = P sin θ + μₖN. For downhill release, ⎮a⎮ = g(sin θ − μₖ cos θ) after slipping begins.',
    task: 'Compare releases at 20° and 30° on the rough surface. Use the force arrows to explain the onset of motion and the speed graph to find the acceleration.',
  },
};

type Misconception = {
  id: string;
  claim: string;
  diagramHint: string;
  equationHint: string;
  explanation: string;
  test: 'same-height' | 'forces' | 'release' | 'design';
};

export const misconceptions: Misconception[] = [
  {
    id: 'shallower-saves-energy',
    claim: 'A shallower ramp saves energy.',
    diagramHint: 'Compare the force arrows and full travel trails at the same final height.',
    equationHint: 'For ideal steady motion, input work F × L equals the increase P × h.',
    explanation: 'All four ideal routes give the 60 N load 18 J of gravitational potential energy. Sliding friction adds energy transfer to the surfaces, which increases with ramp length at fixed rise and fixed coefficient.',
    test: 'same-height',
  },
  {
    id: 'weight-changes',
    claim: 'A load weighs less on a ramp.',
    diagramHint: 'Change the angle and watch the vertical weight arrow and its downslope component.',
    equationHint: 'Weight is P = mg. Its downslope component has magnitude P sin θ.',
    explanation: 'The weight stays vertically downward with the same magnitude. A gentler slope reduces the downslope component that the pull must balance.',
    test: 'forces',
  },
  {
    id: 'normal-equals-weight',
    claim: 'The normal force always equals the weight.',
    diagramHint: 'Compare the arrow perpendicular to the surface with the vertical weight arrow.',
    equationHint: 'For a parallel pull on this ramp, N = P cos θ.',
    explanation: 'On a slope, the normal force balances the perpendicular component of weight. Its magnitude equals the weight when the ramp is horizontal.',
    test: 'forces',
  },
  {
    id: 'static-at-limit',
    claim: 'Static friction is always at its maximum.',
    diagramHint: 'Release at 20° and compare the uphill friction arrow with the downslope gravity component.',
    equationHint: 'For an unforced crate at rest, fₛ = P sin θ while P sin θ ≤ μₛN.',
    explanation: 'Static friction supplies the force needed for rest up to its limit. Under unforced release above the threshold, kinetic friction opposes the downhill slide.',
    test: 'release',
  },
  {
    id: 'longer-always-better',
    claim: 'A longer ramp is always the better choice.',
    diagramHint: 'Compare each ramp’s span with the available board length. Then test the same board with a rough surface.',
    equationHint: 'Check L ≤ 1.30 m and F ≤ 18 N. For a sliding crate, include μₖN in the effort.',
    explanation: 'The ideal 1.20 m ramp works within both limits. The 1.80 m ramp needs less force and exceeds the board limit. On the rough surface, the 1.30 m ramp already exceeds the available pull.',
    test: 'design',
  },
];

export const practical = {
  title: 'Practical · Same load, same height',
  aim: 'Investigate how ramp length affects steady effort and work for a fixed load and rise.',
  equipment: 'Virtual cart, sliding crate, spring balance, vertical lift, ramp with interchangeable surfaces and rulers.',
  procedure: [
    'Set the load to 60 N and the rise to 0.30 m. Select the ideal cart. Predict which route will need the smallest effort.',
    'Lift the cart vertically at steady speed. Record the scale reading, the lift distance and the rise.',
    'Pull the cart steadily up the 0.60 m and 1.20 m ramps. Lock the height and keep the balance parallel to each ramp. Record the steady effort and travel for each.',
    'Calculate input work as effort × pull distance and useful work as load × rise. Compare measured MA with ideal MA for each route.',
    'Repeat the 1.20 m run with the crate on the medium surface. Record the effort and calculate the energy transferred to the surfaces.',
  ],
  questions: [
    'Which quantities did you hold constant? Explain the change in the scale reading using the change in pull distance.',
    'Board-style transfer. A 60 N crate is pulled up a 1.20 m ramp to a 0.30 m rise with a steady effort of 26.62 N. Find MA, VR and efficiency. Derive η = MA ÷ VR from the two work expressions.',
    'Under the 1.30 m board limit and 18 N effort limit, which ideal preset works? Use your measurements to explain what happens on the rough surface.',
    'Extension. Release a crate on the rough surface at 20°, then reset and try 30°. Use the position and speed graphs to support your conclusion about the onset of sliding.',
  ],
};
