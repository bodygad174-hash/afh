import type { IconId } from '../types/studio';

export interface IconStroke {
  points: [number, number][];
  color: 'primary' | 'accent';
  width?: number;
}

export interface IconDefinition {
  id: IconId;
  labelAr: string;
  labelEn: string;
  strokes: IconStroke[];
}

export function getStrokeLength(points: [number, number][]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0];
    const dy = points[i][1] - points[i - 1][1];
    len += Math.hypot(dx, dy);
  }
  return len;
}

export function getIconTotalLength(strokes: IconStroke[]): number {
  return strokes.reduce((sum, s) => sum + Math.max(getStrokeLength(s.points), 1), 0);
}

export function sampleStrokeAt(
  points: [number, number][],
  targetDistance: number
): { x: number; y: number; drawnPoints: [number, number][] } {
  if (points.length === 0) {
    return { x: 50, y: 50, drawnPoints: [] };
  }
  if (points.length === 1 || targetDistance <= 0) {
    return { x: points[0][0], y: points[0][1], drawnPoints: [points[0]] };
  }

  const drawnPoints: [number, number][] = [points[0]];
  let traversed = 0;

  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const segLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);

    if (traversed + segLen >= targetDistance) {
      const remaining = targetDistance - traversed;
      const t = segLen > 0 ? remaining / segLen : 1;
      const x = p0[0] + (p1[0] - p0[0]) * t;
      const y = p0[1] + (p1[1] - p0[1]) * t;
      drawnPoints.push([x, y]);
      return { x, y, drawnPoints };
    }

    traversed += segLen;
    drawnPoints.push(p1);
  }

  const last = points[points.length - 1];
  return { x: last[0], y: last[1], drawnPoints };
}

export const ICON_DEFINITIONS: Record<Exclude<IconId, 'none'>, IconDefinition> = {
  'open-book': {
    id: 'open-book',
    labelAr: 'كتاب مفتوح',
    labelEn: 'Open Book',
    strokes: [
      // Left cover & page outer contour
      {
        color: 'primary',
        width: 3.2,
        points: [
          [50, 74],
          [22, 68],
          [12, 74],
          [12, 34],
          [24, 28],
          [50, 36],
        ],
      },
      // Right cover & page outer contour
      {
        color: 'primary',
        width: 3.2,
        points: [
          [50, 36],
          [76, 28],
          [88, 34],
          [88, 74],
          [78, 68],
          [50, 74],
        ],
      },
      // Center spine
      {
        color: 'primary',
        width: 3,
        points: [
          [50, 36],
          [50, 74],
        ],
      },
      // Left inner text lines (accent)
      {
        color: 'accent',
        width: 2.5,
        points: [
          [23, 44],
          [41, 47],
        ],
      },
      {
        color: 'accent',
        width: 2.5,
        points: [
          [23, 55],
          [41, 58],
        ],
      },
      // Right inner text lines (accent)
      {
        color: 'accent',
        width: 2.5,
        points: [
          [59, 47],
          [77, 44],
        ],
      },
      {
        color: 'accent',
        width: 2.5,
        points: [
          [59, 58],
          [77, 55],
        ],
      },
    ],
  },
  'graduation-cap': {
    id: 'graduation-cap',
    labelAr: 'قبعة تخرج',
    labelEn: 'Graduation Cap',
    strokes: [
      // Top diamond mortarboard
      {
        color: 'primary',
        width: 3.2,
        points: [
          [50, 20],
          [88, 38],
          [50, 56],
          [12, 38],
          [50, 20],
        ],
      },
      // Cap skull base
      {
        color: 'primary',
        width: 3.2,
        points: [
          [26, 46],
          [26, 68],
          [38, 74],
          [50, 76],
          [62, 74],
          [74, 68],
          [74, 46],
        ],
      },
      // Tassel cord & drop (accent)
      {
        color: 'accent',
        width: 2.8,
        points: [
          [82, 41],
          [82, 64],
        ],
      },
      {
        color: 'accent',
        width: 3,
        points: [
          [79, 64],
          [85, 64],
          [84, 72],
          [80, 72],
          [79, 64],
        ],
      },
    ],
  },
  lightbulb: {
    id: 'lightbulb',
    labelAr: 'فكرة / مصباح',
    labelEn: 'Lightbulb',
    strokes: [
      // Bulb dome
      {
        color: 'primary',
        width: 3.2,
        points: [
          [40, 68],
          [38, 60],
          [30, 52],
          [28, 42],
          [32, 31],
          [41, 25],
          [50, 23],
          [59, 25],
          [68, 31],
          [72, 42],
          [70, 52],
          [62, 60],
          [60, 68],
          [40, 68],
        ],
      },
      // Base rings
      {
        color: 'primary',
        width: 3,
        points: [
          [42, 75],
          [58, 75],
        ],
      },
      {
        color: 'primary',
        width: 3,
        points: [
          [44, 82],
          [56, 82],
        ],
      },
      // Filament (accent)
      {
        color: 'accent',
        width: 2.6,
        points: [
          [45, 68],
          [45, 50],
          [50, 44],
          [55, 50],
          [55, 68],
        ],
      },
      // Radiating rays (accent)
      {
        color: 'accent',
        width: 2.6,
        points: [
          [50, 8],
          [50, 15],
        ],
      },
      {
        color: 'accent',
        width: 2.6,
        points: [
          [22, 18],
          [28, 24],
        ],
      },
      {
        color: 'accent',
        width: 2.6,
        points: [
          [78, 18],
          [72, 24],
        ],
      },
      {
        color: 'accent',
        width: 2.6,
        points: [
          [14, 42],
          [21, 42],
        ],
      },
      {
        color: 'accent',
        width: 2.6,
        points: [
          [86, 42],
          [79, 42],
        ],
      },
    ],
  },
  'magnifying-glass': {
    id: 'magnifying-glass',
    labelAr: 'عدسة بحث',
    labelEn: 'Magnifying Glass',
    strokes: [
      // Outer lens circle (16-segment smooth octagon/circle)
      {
        color: 'primary',
        width: 3.4,
        points: [
          [42, 18],
          [52, 20],
          [60, 26],
          [65, 35],
          [66, 45],
          [62, 55],
          [54, 62],
          [44, 65],
          [34, 64],
          [25, 58],
          [20, 49],
          [19, 39],
          [23, 29],
          [31, 21],
          [42, 18],
        ],
      },
      // Inner lens glare arc (accent)
      {
        color: 'accent',
        width: 2.6,
        points: [
          [29, 34],
          [34, 28],
          [43, 26],
        ],
      },
      // Handle
      {
        color: 'primary',
        width: 4,
        points: [
          [59, 59],
          [82, 82],
        ],
      },
    ],
  },
  rocket: {
    id: 'rocket',
    labelAr: 'انطلاقة / صاروخ',
    labelEn: 'Rocket',
    strokes: [
      // Body
      {
        color: 'primary',
        width: 3.2,
        points: [
          [50, 14],
          [63, 30],
          [64, 54],
          [57, 68],
          [43, 68],
          [36, 54],
          [37, 30],
          [50, 14],
        ],
      },
      // Left & right fins
      {
        color: 'primary',
        width: 3,
        points: [
          [36, 50],
          [22, 64],
          [28, 72],
          [40, 64],
        ],
      },
      {
        color: 'primary',
        width: 3,
        points: [
          [64, 50],
          [78, 64],
          [72, 72],
          [60, 64],
        ],
      },
      // Window (accent)
      {
        color: 'accent',
        width: 2.8,
        points: [
          [50, 32],
          [56, 36],
          [56, 44],
          [50, 48],
          [44, 44],
          [44, 36],
          [50, 32],
        ],
      },
      // Flame (accent)
      {
        color: 'accent',
        width: 2.8,
        points: [
          [45, 72],
          [50, 86],
          [55, 72],
        ],
      },
    ],
  },
  globe: {
    id: 'globe',
    labelAr: 'عالمي / شبكة',
    labelEn: 'Globe',
    strokes: [
      // Outer circle
      {
        color: 'primary',
        width: 3.2,
        points: [
          [50, 16],
          [66, 20],
          [78, 32],
          [83, 49],
          [78, 66],
          [66, 78],
          [50, 83],
          [34, 78],
          [22, 66],
          [17, 49],
          [22, 32],
          [34, 20],
          [50, 16],
        ],
      },
      // Meridian
      {
        color: 'accent',
        width: 2.4,
        points: [
          [50, 16],
          [62, 34],
          [62, 65],
          [50, 83],
          [38, 65],
          [38, 34],
          [50, 16],
        ],
      },
      // Equator & latitude
      {
        color: 'accent',
        width: 2.4,
        points: [
          [18, 49],
          [82, 49],
        ],
      },
      {
        color: 'primary',
        width: 2.4,
        points: [
          [24, 33],
          [76, 33],
        ],
      },
      {
        color: 'primary',
        width: 2.4,
        points: [
          [24, 65],
          [76, 65],
        ],
      },
    ],
  },
  atom: {
    id: 'atom',
    labelAr: 'علوم / ذرة',
    labelEn: 'Science Atom',
    strokes: [
      // Orbit 1
      {
        color: 'primary',
        width: 2.8,
        points: [
          [20, 26],
          [38, 22],
          [62, 38],
          [80, 74],
          [62, 78],
          [38, 62],
          [20, 26],
        ],
      },
      // Orbit 2
      {
        color: 'primary',
        width: 2.8,
        points: [
          [80, 26],
          [62, 22],
          [38, 38],
          [20, 74],
          [38, 78],
          [62, 62],
          [80, 26],
        ],
      },
      // Horizontal orbit (accent)
      {
        color: 'accent',
        width: 2.6,
        points: [
          [12, 50],
          [30, 41],
          [70, 41],
          [88, 50],
          [70, 59],
          [30, 59],
          [12, 50],
        ],
      },
      // Core
      {
        color: 'accent',
        width: 3.6,
        points: [
          [47, 50],
          [50, 47],
          [53, 50],
          [50, 53],
          [47, 50],
        ],
      },
    ],
  },
  'chart-up': {
    id: 'chart-up',
    labelAr: 'نمو وتطور',
    labelEn: 'Growth Chart',
    strokes: [
      // Axes
      {
        color: 'primary',
        width: 3.2,
        points: [
          [18, 20],
          [18, 80],
          [84, 80],
        ],
      },
      // Bars
      {
        color: 'primary',
        width: 3,
        points: [
          [28, 80],
          [28, 60],
          [38, 60],
          [38, 80],
        ],
      },
      {
        color: 'primary',
        width: 3,
        points: [
          [47, 80],
          [47, 46],
          [57, 46],
          [57, 80],
        ],
      },
      {
        color: 'primary',
        width: 3,
        points: [
          [66, 80],
          [66, 30],
          [76, 30],
          [76, 80],
        ],
      },
      // Trend arrow (accent)
      {
        color: 'accent',
        width: 3,
        points: [
          [26, 48],
          [48, 34],
          [76, 18],
        ],
      },
      {
        color: 'accent',
        width: 3,
        points: [
          [66, 18],
          [76, 18],
          [74, 28],
        ],
      },
    ],
  },
  code: {
    id: 'code',
    labelAr: 'برمجة وتقنية',
    labelEn: 'Code Brackets',
    strokes: [
      // Left bracket <
      {
        color: 'primary',
        width: 3.6,
        points: [
          [36, 28],
          [16, 50],
          [36, 72],
        ],
      },
      // Slash /
      {
        color: 'accent',
        width: 3.4,
        points: [
          [58, 22],
          [42, 78],
        ],
      },
      // Right bracket >
      {
        color: 'primary',
        width: 3.6,
        points: [
          [64, 28],
          [84, 50],
          [64, 72],
        ],
      },
    ],
  },
  award: {
    id: 'award',
    labelAr: 'تميز وجائزة',
    labelEn: 'Award Medal',
    strokes: [
      // Medal circle
      {
        color: 'primary',
        width: 3.2,
        points: [
          [50, 18],
          [64, 24],
          [70, 38],
          [64, 52],
          [50, 58],
          [36, 52],
          [30, 38],
          [36, 24],
          [50, 18],
        ],
      },
      // Ribbons (accent)
      {
        color: 'accent',
        width: 3,
        points: [
          [38, 56],
          [30, 84],
          [44, 76],
          [48, 84],
          [48, 58],
        ],
      },
      {
        color: 'accent',
        width: 3,
        points: [
          [62, 56],
          [70, 84],
          [56, 76],
          [52, 84],
          [52, 58],
        ],
      },
      // Inner star check
      {
        color: 'accent',
        width: 2.8,
        points: [
          [42, 38],
          [48, 44],
          [59, 32],
        ],
      },
    ],
  },
  'play-badge': {
    id: 'play-badge',
    labelAr: 'فيديو وعرض',
    labelEn: 'Play Badge',
    strokes: [
      // Rounded screen
      {
        color: 'primary',
        width: 3.2,
        points: [
          [16, 24],
          [84, 24],
          [84, 76],
          [16, 76],
          [16, 24],
        ],
      },
      // Play triangle (accent)
      {
        color: 'accent',
        width: 3.2,
        points: [
          [42, 36],
          [66, 50],
          [42, 64],
          [42, 36],
        ],
      },
    ],
  },
  'check-shield': {
    id: 'check-shield',
    labelAr: 'ثقة وجودة',
    labelEn: 'Quality Shield',
    strokes: [
      // Shield outline
      {
        color: 'primary',
        width: 3.2,
        points: [
          [50, 14],
          [80, 26],
          [76, 56],
          [50, 84],
          [24, 56],
          [20, 26],
          [50, 14],
        ],
      },
      // Checkmark (accent)
      {
        color: 'accent',
        width: 3.4,
        points: [
          [36, 48],
          [46, 59],
          [66, 36],
        ],
      },
    ],
  },
};

export const ICON_LIST = Object.values(ICON_DEFINITIONS);
