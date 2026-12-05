import type {
  PolynomialCoeffs,
  SpecialFormulaId,
  WorkspaceBlockState,
} from '../shared/protocol.ts';
import {getBundle, type LanguageCode} from '../i18n/translations.ts';

export type TermKey = keyof PolynomialCoeffs;

export interface TheoryTopic {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  keyRule: string;
  defaultCoeffs: PolynomialCoeffs;
}

export interface SpecialPieceSpec {
  slotId: string;
  label: string;
  sign: 1 | -1;
  termTag: string;
  /** Size multipliers in meters from scaled (a, b): [wx, wy, wz] */
  sizeExpr: (a: number, b: number) => [number, number, number];
  /** Whole-number Lego stud counts on top face: [cols, rows] */
  studExpr: (aUnits: number, bUnits: number) => [number, number];
  /** Assembled local center relative to assembly center */
  assembledCenter: (a: number, b: number) => [number, number, number];
  /** Outward explosion direction unit-ish vector */
  explodeDir: [number, number, number];
  colorHex: number;
}

export interface SpecialFormulaSpec {
  id: SpecialFormulaId;
  name: string;
  symbolicFormula: string;
  expandedFormula: string;
  insight: string;
  pieces: SpecialPieceSpec[];
  frameSize: (a: number, b: number) => [number, number, number];
}

export interface RulePopup {
  id: string;
  title: string;
  formula: string;
  explanation: string;
}

export interface PaletteItem {
  id: string;
  label: string;
  coeffs: PolynomialCoeffs;
  primaryTerm: TermKey;
  sign: 1 | -1;
}

export interface ExerciseSpec {
  id: string;
  title: string;
  prompt: string;
  hintTopic: string;
  target: PolynomialCoeffs;
  initialBlocks: Omit<WorkspaceBlockState, 'id'>[];
  palette: PaletteItem[];
  ruleId: string;
}

export interface EvaluationFeedback {
  matched: boolean;
  tone: 'success' | 'encourage' | 'tip';
  headline: string;
  message: string;
  rulePopup: RulePopup | null;
}

export const THEORY_TOPICS: TheoryTopic[] = [
  {
    id: 'anatomy',
    title: '1. Polynomial Anatomy',
    subtitle: 'Monomials, Coefficients & Degree',
    summary:
      'A polynomial is a sum of monomials (terms like 2x² or -3x). Each term has a numeric coefficient and a variable power. The highest exponent determines the polynomial’s degree.',
    keyRule: 'Standard Form: order terms from highest exponent to lowest (x³ -> x² -> x -> constant).',
    defaultCoeffs: {x3: 0, x2: 1, x1: 2, c0: 1},
  },
  {
    id: 'liketerms',
    title: '2. Like Terms & Shape',
    subtitle: 'Why only matching powers combine',
    summary:
      'In 3D algebra, x² is a flat square tile, x is a rectangular bar, and 1 is a small unit block. You can combine 2x + 3x = 5x because they share the exact same shape and dimension.',
    keyRule: 'Like Terms have identical variable powers; add or subtract only their coefficients.',
    defaultCoeffs: {x3: 0, x2: 2, x1: -1, c0: 2},
  },
  {
    id: 'operations',
    title: '3. Add & Subtract',
    subtitle: 'Zero pairs and sign flipping',
    summary:
      'Adding polynomials groups matching shapes together. Subtracting a polynomial reverses the sign of every term inside the parentheses—turning positive blocks into negative ones and vice versa.',
    keyRule: 'Zero Pair: (+x) + (-x) = 0. Subtracting (-a) is identical to adding (+a).',
    defaultCoeffs: {x3: 0, x2: 1, x1: -2, c0: 3},
  },
  {
    id: 'specials',
    title: '4. Geometric Products',
    subtitle: 'Area and volume as algebra',
    summary:
      'Multiplying two binomials like (a + b)(a + b) builds a physical rectangle or cube. Breaking that shape into sub-prisms reveals every term of a special product formula!',
    keyRule: 'Area = width × height. Every sub-region is one term in the expanded polynomial.',
    defaultCoeffs: {x3: 1, x2: 2, x1: 1, c0: 0},
  },
];

export const RULES_LIBRARY: Record<string, RulePopup> = {
  likeTerms: {
    id: 'likeTerms',
    title: 'Rule: Combining Like Terms',
    formula: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
    explanation:
      'Only terms with the exact same variable and exponent can combine. In 3D, square x² tiles never merge into linear x bars—count each shape separately.',
  },
  subtractSign: {
    id: 'subtractSign',
    title: 'Rule: Subtracting Polynomials',
    formula: 'A - (B - C) = A - B + C',
    explanation:
      'Subtracting a block is the same as adding its opposite sign. Watch carefully when subtracting a negative term: two negatives invert back to positive!',
  },
  zeroPair: {
    id: 'zeroPair',
    title: 'Concept: Additive Inverses (Zero Pairs)',
    formula: '(+xⁿ) + (-xⁿ) = 0',
    explanation:
      'A positive block and a matching negative block of the same degree cancel to zero. Clearing zero pairs leaves your polynomial in simplest form.',
  },
  squareSum: {
    id: 'squareSum',
    title: 'Special Product: Square of a Sum',
    formula: '(x + 1)² = x² + 2x + 1',
    explanation:
      'Squaring a binomial never equals just x² + 1! Think of the 2D square with side (x + 1): beside x² and 1², there are two x·1 rectangles.',
  },
  cubicDegree: {
    id: 'cubicDegree',
    title: 'Concept: Standard Degree Balance',
    formula: 'P(x) = a·x² + b·x + c',
    explanation:
      'Check each degree independently: first compare the x² squares, then the x bars, and finally the constant unit cubes.',
  },
};

const PLANAR_BRICK_H = 0.048;

export const SPECIAL_FORMULAS: Record<SpecialFormulaId, SpecialFormulaSpec> = {
  sumSq: {
    id: 'sumSq',
    name: 'Square of a Sum',
    symbolicFormula: '(a + b)²',
    expandedFormula: 'a² + 2ab + b²',
    insight: 'A square of side (a + b) splits into one a² square, two ab rectangles, and one b² square.',
    frameSize: (a, b) => [a + b, PLANAR_BRICK_H, a + b],
    pieces: [
      {
        slotId: 'sq_a2',
        label: 'a²',
        sign: 1,
        termTag: 'a²',
        sizeExpr: (a) => [a, PLANAR_BRICK_H, a],
        studExpr: (a) => [a, a],
        assembledCenter: (_a, b) => [-b / 2, 0, -b / 2],
        explodeDir: [-0.85, 0, -0.85],
        colorHex: 0x2563eb,
      },
      {
        slotId: 'sq_ab1',
        label: '+ab',
        sign: 1,
        termTag: 'ab',
        sizeExpr: (a, b) => [b, PLANAR_BRICK_H, a],
        studExpr: (a, b) => [b, a],
        assembledCenter: (a, b) => [a / 2, 0, -b / 2],
        explodeDir: [0.95, 0, -0.55],
        colorHex: 0x10b981,
      },
      {
        slotId: 'sq_ab2',
        label: '+ab',
        sign: 1,
        termTag: 'ab',
        sizeExpr: (a, b) => [a, PLANAR_BRICK_H, b],
        studExpr: (a, b) => [a, b],
        assembledCenter: (a, b) => [-b / 2, 0, a / 2],
        explodeDir: [-0.55, 0, 0.95],
        colorHex: 0x10b981,
      },
      {
        slotId: 'sq_b2',
        label: 'b²',
        sign: 1,
        termTag: 'b²',
        sizeExpr: (_a, b) => [b, PLANAR_BRICK_H, b],
        studExpr: (_a, b) => [b, b],
        assembledCenter: (a) => [a / 2, 0, a / 2],
        explodeDir: [0.9, 0, 0.9],
        colorHex: 0xf59e0b,
      },
    ],
  },
  diffSq: {
    id: 'diffSq',
    name: 'Square of a Difference',
    symbolicFormula: '(a - b)²',
    expandedFormula: 'a² - 2ab + b²',
    insight: 'Start with a². Removing two a×b strips subtracts the b² corner twice, so we add +b² back!',
    frameSize: (a) => [a, PLANAR_BRICK_H * 4, a],
    pieces: [
      {
        slotId: 'ds_a2',
        label: 'a²',
        sign: 1,
        termTag: 'a²',
        sizeExpr: (a) => [a, PLANAR_BRICK_H, a],
        studExpr: (a) => [a, a],
        assembledCenter: () => [0, -PLANAR_BRICK_H * 1.5, 0],
        explodeDir: [0, 0, 0],
        colorHex: 0x2563eb,
      },
      {
        slotId: 'ds_neg_ab1',
        label: '-ab',
        sign: -1,
        termTag: '-ab',
        sizeExpr: (a, b) => [b, PLANAR_BRICK_H, a],
        studExpr: (a, b) => [b, a],
        assembledCenter: (a, b) => [(a - b) / 2, -PLANAR_BRICK_H * 0.5, 0],
        explodeDir: [0.9, 0.35, 0],
        colorHex: 0xf43f5e,
      },
      {
        slotId: 'ds_neg_ab2',
        label: '-ab',
        sign: -1,
        termTag: '-ab',
        sizeExpr: (a, b) => [a, PLANAR_BRICK_H, b],
        studExpr: (a, b) => [a, b],
        assembledCenter: (a, b) => [0, PLANAR_BRICK_H * 0.5, (a - b) / 2],
        explodeDir: [0, 0.7, 0.9],
        colorHex: 0xf43f5e,
      },
      {
        slotId: 'ds_b2',
        label: '+b²',
        sign: 1,
        termTag: 'b²',
        sizeExpr: (_a, b) => [b, PLANAR_BRICK_H, b],
        studExpr: (_a, b) => [b, b],
        assembledCenter: (a, b) => [(a - b) / 2, PLANAR_BRICK_H * 1.5, (a - b) / 2],
        explodeDir: [0.85, 1.05, 0.85],
        colorHex: 0xf59e0b,
      },
    ],
  },
  diffOfSq: {
    id: 'diffOfSq',
    name: 'Difference of Squares',
    symbolicFormula: '(a + b)(a - b)',
    expandedFormula: 'a² - b²',
    insight: 'A rectangle of width (a + b) and depth (a - b) rearranges cleanly into a² with the b² corner removed.',
    frameSize: (a) => [a, PLANAR_BRICK_H, a],
    pieces: [
      {
        slotId: 'dos_core',
        label: 'a(a-b)',
        sign: 1,
        termTag: 'a² - ab',
        sizeExpr: (a, b) => [a, PLANAR_BRICK_H, a - b],
        studExpr: (a, b) => [a, a - b],
        assembledCenter: (_a, b) => [0, 0, -b / 2],
        explodeDir: [0, 0, -0.75],
        colorHex: 0x2563eb,
      },
      {
        slotId: 'dos_wing',
        label: 'b(a-b)',
        sign: 1,
        termTag: '+ab - b²',
        sizeExpr: (a, b) => [a - b, PLANAR_BRICK_H, b],
        studExpr: (a, b) => [a - b, b],
        assembledCenter: (a, b) => [-b / 2, 0, (a - b) / 2],
        explodeDir: [-0.75, 0, 0.75],
        colorHex: 0x10b981,
      },
      {
        slotId: 'dos_cut',
        label: '-b²',
        sign: -1,
        termTag: '-b²',
        sizeExpr: (_a, b) => [b, PLANAR_BRICK_H, b],
        studExpr: (_a, b) => [b, b],
        assembledCenter: (a, b) => [(a - b) / 2, 0, (a - b) / 2],
        explodeDir: [0.85, 0.45, 0.85],
        colorHex: 0xf43f5e,
      },
    ],
  },
  sumCube: {
    id: 'sumCube',
    name: 'Cube of a Sum',
    symbolicFormula: '(a + b)³',
    expandedFormula: 'a³ + 3a²b + 3ab² + b³',
    insight: 'A cube of side (a + b) divides into 8 prisms: one a³ cube, three a²b slabs, three ab² bars, and one b³ corner cube.',
    frameSize: (a, b) => [a + b, a + b, a + b],
    pieces: [
      {
        slotId: 'cb_a3',
        label: 'a³',
        sign: 1,
        termTag: 'a³',
        sizeExpr: (a) => [a, a, a],
        studExpr: (a) => [a, a],
        assembledCenter: (_a, b) => [-b / 2, -b / 2, -b / 2],
        explodeDir: [-0.8, -0.5, -0.8],
        colorHex: 0x2563eb,
      },
      {
        slotId: 'cb_a2b_x',
        label: 'a²b',
        sign: 1,
        termTag: 'a²b',
        sizeExpr: (a, b) => [b, a, a],
        studExpr: (a, b) => [b, a],
        assembledCenter: (a, b) => [a / 2, -b / 2, -b / 2],
        explodeDir: [1.0, -0.35, -0.5],
        colorHex: 0x10b981,
      },
      {
        slotId: 'cb_a2b_y',
        label: 'a²b',
        sign: 1,
        termTag: 'a²b',
        sizeExpr: (a, b) => [a, b, a],
        studExpr: (a) => [a, a],
        assembledCenter: (a, b) => [-b / 2, a / 2, -b / 2],
        explodeDir: [-0.4, 1.0, -0.4],
        colorHex: 0x10b981,
      },
      {
        slotId: 'cb_a2b_z',
        label: 'a²b',
        sign: 1,
        termTag: 'a²b',
        sizeExpr: (a, b) => [a, a, b],
        studExpr: (a, b) => [a, b],
        assembledCenter: (a, b) => [-b / 2, -b / 2, a / 2],
        explodeDir: [-0.45, -0.35, 1.0],
        colorHex: 0x10b981,
      },
      {
        slotId: 'cb_ab2_xy',
        label: 'ab²',
        sign: 1,
        termTag: 'ab²',
        sizeExpr: (a, b) => [b, b, a],
        studExpr: (a, b) => [b, a],
        assembledCenter: (a, b) => [a / 2, a / 2, -b / 2],
        explodeDir: [0.85, 0.85, -0.4],
        colorHex: 0xa855f7,
      },
      {
        slotId: 'cb_ab2_xz',
        label: 'ab²',
        sign: 1,
        termTag: 'ab²',
        sizeExpr: (a, b) => [b, a, b],
        studExpr: (_a, b) => [b, b],
        assembledCenter: (a, b) => [a / 2, -b / 2, a / 2],
        explodeDir: [0.85, -0.35, 0.85],
        colorHex: 0xa855f7,
      },
      {
        slotId: 'cb_ab2_yz',
        label: 'ab²',
        sign: 1,
        termTag: 'ab²',
        sizeExpr: (a, b) => [a, b, b],
        studExpr: (a, b) => [a, b],
        assembledCenter: (a, b) => [-b / 2, a / 2, a / 2],
        explodeDir: [-0.35, 0.85, 0.85],
        colorHex: 0xa855f7,
      },
      {
        slotId: 'cb_b3',
        label: 'b³',
        sign: 1,
        termTag: 'b³',
        sizeExpr: (_a, b) => [b, b, b],
        studExpr: (_a, b) => [b, b],
        assembledCenter: (a) => [a / 2, a / 2, a / 2],
        explodeDir: [1.0, 1.0, 1.0],
        colorHex: 0xf59e0b,
      },
    ],
  },
};

export const EXERCISES: ExerciseSpec[] = [
  {
    id: 'ex1',
    title: 'Exercise 1 · Polynomial Sum',
    prompt: 'Combine blocks in the workspace to solve:\n(x² + 2x) + (x + 2)',
    hintTopic: 'likeTerms',
    target: {x3: 0, x2: 1, x1: 3, c0: 2},
    initialBlocks: [
      {term: 'x2', sign: 1, count: 1, position: [-0.14, 0, 0]},
      {term: 'x1', sign: 1, count: 1, position: [0.02, 0, -0.05]},
    ],
    palette: [
      {id: 'p_x2', label: '+x²', coeffs: {x3: 0, x2: 1, x1: 0, c0: 0}, primaryTerm: 'x2', sign: 1},
      {id: 'p_x1', label: '+x', coeffs: {x3: 0, x2: 0, x1: 1, c0: 0}, primaryTerm: 'x1', sign: 1},
      {id: 'p_c0', label: '+1', coeffs: {x3: 0, x2: 0, x1: 0, c0: 1}, primaryTerm: 'c0', sign: 1},
      {id: 'p_nx1', label: '-x', coeffs: {x3: 0, x2: 0, x1: -1, c0: 0}, primaryTerm: 'x1', sign: -1},
    ],
    ruleId: 'likeTerms',
  },
  {
    id: 'ex2',
    title: 'Exercise 2 · Subtracting Terms',
    prompt: 'Starting from (2x² + 3x + 1), subtract (x² + 2x - 1) in your workspace.',
    hintTopic: 'subtractSign',
    target: {x3: 0, x2: 1, x1: 1, c0: 2},
    initialBlocks: [
      {term: 'x2', sign: 1, count: 1, position: [-0.16, 0, 0]},
      {term: 'x2', sign: 1, count: 1, position: [-0.04, 0, 0]},
      {term: 'x1', sign: 1, count: 1, position: [0.08, 0, -0.08]},
      {term: 'x1', sign: 1, count: 1, position: [0.08, 0, 0]},
      {term: 'x1', sign: 1, count: 1, position: [0.08, 0, 0.08]},
      {term: 'c0', sign: 1, count: 1, position: [0.18, 0, 0]},
    ],
    palette: [
      {id: 'p_x2', label: 'x²', coeffs: {x3: 0, x2: 1, x1: 0, c0: 0}, primaryTerm: 'x2', sign: 1},
      {id: 'p_x1', label: 'x', coeffs: {x3: 0, x2: 0, x1: 1, c0: 0}, primaryTerm: 'x1', sign: 1},
      {id: 'p_c0', label: '1', coeffs: {x3: 0, x2: 0, x1: 0, c0: 1}, primaryTerm: 'c0', sign: 1},
      {id: 'p_nx2', label: '-x²', coeffs: {x3: 0, x2: -1, x1: 0, c0: 0}, primaryTerm: 'x2', sign: -1},
      {id: 'p_nx1', label: '-x', coeffs: {x3: 0, x2: 0, x1: -1, c0: 0}, primaryTerm: 'x1', sign: -1},
      {id: 'p_nc0', label: '-1', coeffs: {x3: 0, x2: 0, x1: 0, c0: -1}, primaryTerm: 'c0', sign: -1},
    ],
    ruleId: 'subtractSign',
  },
  {
    id: 'ex3',
    title: 'Exercise 3 · Cancel Zero Pairs',
    prompt:
      'Simplify (2x² - x² - x + 1 - 1) on your workspace:\ncancel every opposite (+ / -) pair until none remain, then press Check.',
    hintTopic: 'zeroPair',
    target: {x3: 0, x2: 1, x1: -1, c0: 0},
    initialBlocks: [
      {term: 'x2', sign: 1, count: 1, position: [-0.14, 0, -0.04]},
      {term: 'x2', sign: 1, count: 1, position: [-0.02, 0, -0.04]},
      {term: 'x2', sign: -1, count: 1, position: [-0.08, 0, 0.08]},
      {term: 'x1', sign: -1, count: 1, position: [0.06, 0, 0]},
      {term: 'c0', sign: 1, count: 1, position: [0.16, 0, -0.04]},
      {term: 'c0', sign: -1, count: 1, position: [0.16, 0, 0.06]},
    ],
    palette: [
      {id: 'p_x2', label: '+x²', coeffs: {x3: 0, x2: 1, x1: 0, c0: 0}, primaryTerm: 'x2', sign: 1},
      {id: 'p_x1', label: '+x', coeffs: {x3: 0, x2: 0, x1: 1, c0: 0}, primaryTerm: 'x1', sign: 1},
      {id: 'p_nx1', label: '-x', coeffs: {x3: 0, x2: 0, x1: -1, c0: 0}, primaryTerm: 'x1', sign: -1},
      {id: 'p_c0', label: '+1', coeffs: {x3: 0, x2: 0, x1: 0, c0: 1}, primaryTerm: 'c0', sign: 1},
    ],
    ruleId: 'zeroPair',
  },
  {
    id: 'ex4',
    title: 'Exercise 4 · Construct (x + 1)²',
    prompt: 'Build the polynomial expansion of (x + 1)² in 3D.',
    hintTopic: 'squareSum',
    target: {x3: 0, x2: 1, x1: 2, c0: 1},
    initialBlocks: [],
    palette: [
      {id: 'p_x2', label: '+x²', coeffs: {x3: 0, x2: 1, x1: 0, c0: 0}, primaryTerm: 'x2', sign: 1},
      {id: 'p_x1', label: '+x', coeffs: {x3: 0, x2: 0, x1: 1, c0: 0}, primaryTerm: 'x1', sign: 1},
      {id: 'p_c0', label: '+1', coeffs: {x3: 0, x2: 0, x1: 0, c0: 1}, primaryTerm: 'c0', sign: 1},
      {id: 'p_nx1', label: '-x', coeffs: {x3: 0, x2: 0, x1: -1, c0: 0}, primaryTerm: 'x1', sign: -1},
    ],
    ruleId: 'squareSum',
  },
  {
    id: 'ex5',
    title: 'Exercise 5 · Subtract Polynomials',
    prompt: 'Build the result of (2x² - x + 3) - (x² - 2x + 1) by adding or subtracting 3D blocks.',
    hintTopic: 'subtractSign',
    target: {x3: 0, x2: 1, x1: 1, c0: 2},
    initialBlocks: [
      {term: 'x2', sign: 1, count: 1, position: [-0.15, 0, -0.04]},
      {term: 'x2', sign: 1, count: 1, position: [-0.03, 0, -0.04]},
      {term: 'x1', sign: -1, count: 1, position: [0.08, 0, 0]},
      {term: 'c0', sign: 1, count: 1, position: [0.16, 0, -0.06]},
      {term: 'c0', sign: 1, count: 1, position: [0.16, 0, 0]},
      {term: 'c0', sign: 1, count: 1, position: [0.16, 0, 0.06]},
    ],
    palette: [
      {id: 'p_x2', label: 'x²', coeffs: {x3: 0, x2: 1, x1: 0, c0: 0}, primaryTerm: 'x2', sign: 1},
      {id: 'p_x1', label: 'x', coeffs: {x3: 0, x2: 0, x1: 1, c0: 0}, primaryTerm: 'x1', sign: 1},
      {id: 'p_c0', label: '1', coeffs: {x3: 0, x2: 0, x1: 0, c0: 1}, primaryTerm: 'c0', sign: 1},
      {id: 'p_nx2', label: '-x²', coeffs: {x3: 0, x2: -1, x1: 0, c0: 0}, primaryTerm: 'x2', sign: -1},
      {id: 'p_nx1', label: '-x', coeffs: {x3: 0, x2: 0, x1: -1, c0: 0}, primaryTerm: 'x1', sign: -1},
      {id: 'p_nc0', label: '-1', coeffs: {x3: 0, x2: 0, x1: 0, c0: -1}, primaryTerm: 'c0', sign: -1},
    ],
    ruleId: 'subtractSign',
  },
];

export function formatPolynomial(c: PolynomialCoeffs): string {
  const parts: string[] = [];
  const terms: Array<{key: TermKey; suffix: string}> = [
    {key: 'x3', suffix: 'x³'},
    {key: 'x2', suffix: 'x²'},
    {key: 'x1', suffix: 'x'},
    {key: 'c0', suffix: ''},
  ];

  for (const {key, suffix} of terms) {
    const val = c[key];
    if (val === 0) continue;
    const abs = Math.abs(val);
    const mag = suffix === '' ? String(abs) : abs === 1 ? suffix : `${abs}${suffix}`;
    if (parts.length === 0) {
      parts.push(val < 0 ? `-${mag}` : mag);
    } else {
      parts.push(val < 0 ? ` - ${mag}` : ` + ${mag}`);
    }
  }

  return parts.length > 0 ? parts.join('') : '0';
}

export function sumWorkspaceBlocks(blocks: WorkspaceBlockState[]): PolynomialCoeffs {
  const total: PolynomialCoeffs = {x3: 0, x2: 0, x1: 0, c0: 0};
  for (const b of blocks) {
    total[b.term] += b.sign * b.count;
  }
  return total;
}

export function formatWorkspaceRaw(blocks: WorkspaceBlockState[]): string {
  const pos: Record<TermKey, number> = {x3: 0, x2: 0, x1: 0, c0: 0};
  const neg: Record<TermKey, number> = {x3: 0, x2: 0, x1: 0, c0: 0};
  for (const b of blocks) {
    if (b.sign > 0) pos[b.term] += b.count;
    else neg[b.term] += b.count;
  }

  const parts: string[] = [];
  const terms: Array<{key: TermKey; suffix: string}> = [
    {key: 'x3', suffix: 'x³'},
    {key: 'x2', suffix: 'x²'},
    {key: 'x1', suffix: 'x'},
    {key: 'c0', suffix: ''},
  ];

  const pushTerm = (signedCount: number, suffix: string) => {
    if (signedCount === 0) return;
    const abs = Math.abs(signedCount);
    const mag = suffix === '' ? String(abs) : abs === 1 ? suffix : `${abs}${suffix}`;
    if (parts.length === 0) {
      parts.push(signedCount < 0 ? `-${mag}` : mag);
    } else {
      parts.push(signedCount < 0 ? ` - ${mag}` : ` + ${mag}`);
    }
  };

  for (const {key, suffix} of terms) {
    pushTerm(pos[key], suffix);
    pushTerm(-neg[key], suffix);
  }

  return parts.length > 0 ? parts.join('') : '0';
}

export function hasUncancelledZeroPairs(blocks: WorkspaceBlockState[]): boolean {
  const pos: Record<TermKey, number> = {x3: 0, x2: 0, x1: 0, c0: 0};
  const neg: Record<TermKey, number> = {x3: 0, x2: 0, x1: 0, c0: 0};
  for (const b of blocks) {
    if (b.sign > 0) pos[b.term] += b.count;
    else neg[b.term] += b.count;
  }
  return (['x3', 'x2', 'x1', 'c0'] as TermKey[]).some(
    (k) => pos[k] > 0 && neg[k] > 0
  );
}

export function polynomialsEqual(a: PolynomialCoeffs, b: PolynomialCoeffs): boolean {
  return a.x3 === b.x3 && a.x2 === b.x2 && a.x1 === b.x1 && a.c0 === b.c0;
}

export function getLocalizedRule(ruleId: string, lang: LanguageCode): RulePopup {
  const t = getBundle(lang);
  const localized = t.exercise.rules[ruleId] ?? t.exercise.rules.likeTerms;
  if (localized) {
    return {
      id: ruleId,
      title: localized.title,
      formula: localized.formula,
      explanation: localized.explanation,
    };
  }
  return RULES_LIBRARY[ruleId] ?? RULES_LIBRARY.likeTerms;
}

/**
 * Evaluates a student's 3D workspace against the target polynomial.
 * Never reveals the numeric answer or explicit step-by-step instructions;
 * instead gives positive encouragement, conceptual tips, and triggers a relevant Rule Pop-Up.
 */
export function evaluateExerciseAttempt(
  blocks: WorkspaceBlockState[],
  exercise: ExerciseSpec,
  attemptCount: number,
  lang: LanguageCode = 'en'
): EvaluationFeedback {
  const t = getBundle(lang).exercise;
  const current = sumWorkspaceBlocks(blocks);
  const target = exercise.target;

  // On zero-pair simplification exercises, require cancelling opposite blocks first
  if (exercise.hintTopic === 'zeroPair' && hasUncancelledZeroPairs(blocks)) {
    return {
      matched: false,
      tone: 'tip',
      headline: t.lookZeroPairsHeadline,
      message: t.lookZeroPairsBody,
      rulePopup: getLocalizedRule('zeroPair', lang),
    };
  }

  if (polynomialsEqual(current, target)) {
    const praise = t.praiseLines[exercise.id.charCodeAt(exercise.id.length - 1) % t.praiseLines.length];
    return {
      matched: true,
      tone: 'success',
      headline: t.targetMatchedHeadline,
      message: praise,
      rulePopup: null,
    };
  }

  // Check if opposite zero pairs exist — great conceptual nudge
  if (hasUncancelledZeroPairs(blocks)) {
    return {
      matched: false,
      tone: 'tip',
      headline: t.lookZeroPairsHeadline,
      message: t.lookZeroPairsBody,
      rulePopup: getLocalizedRule('zeroPair', lang),
    };
  }

  // Check if signs on a term are inverted compared to target
  const signFlippedTerm = (['x3', 'x2', 'x1', 'c0'] as TermKey[]).find(
    (k) => current[k] !== 0 && target[k] !== 0 && Math.sign(current[k]) !== Math.sign(target[k])
  );
  if (signFlippedTerm) {
    return {
      matched: false,
      tone: 'tip',
      headline: t.checkSignHeadline,
      message: t.checkSignBody(t.shapes[signFlippedTerm]),
      rulePopup: getLocalizedRule(exercise.ruleId, lang),
    };
  }

  // Check if special product middle term (x) is missing in (x+1)^2 style problem
  if (exercise.ruleId === 'squareSum' && current.x2 === target.x2 && current.c0 === target.c0 && current.x1 !== target.x1) {
    return {
      matched: false,
      tone: 'tip',
      headline: t.fullAreaHeadline,
      message: t.fullAreaBody,
      rulePopup: getLocalizedRule('squareSum', lang),
    };
  }

  // Check which highest degree differs without revealing target counts
  const diffOrder: TermKey[] = ['x3', 'x2', 'x1', 'c0'];
  const mismatchKey = diffOrder.find((k) => current[k] !== target[k]);
  const rulePopup = attemptCount >= 1 ? getLocalizedRule(exercise.ruleId, lang) : null;

  return {
    matched: false,
    tone: 'encourage',
    headline: t.almostHeadline,
    message: mismatchKey
      ? t.almostMismatchBody(t.shapes[mismatchKey])
      : t.almostGenericBody,
    rulePopup,
  };
}
