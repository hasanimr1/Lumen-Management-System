/**
 * Color-coded module identities and customizable theme presets for Lumen Scholars Academy.
 * Matches the airy pastel-glass bento architecture while keeping distinct color coding per module.
 */

export const MODULE_THEMES = {
  dashboard: {
    label: 'Home',
    shortLabel: 'Home',
    badgeBg: 'bg-[#111827]',
    dotHex: '#7C3AED',
    ringClass: 'ring-violet-200 bg-violet-50 text-violet-700',
    softBg: 'bg-violet-50/90',
    softBorder: 'border-violet-200',
    textAccent: 'text-violet-700',
    pillBg: 'bg-violet-100 text-violet-800',
    headerGradient: 'from-[#0F172A] to-[#4F46E5]',
  },
  demos: {
    label: '3-Day Demos',
    shortLabel: 'Demos',
    badgeBg: 'bg-emerald-600',
    dotHex: '#10B981',
    ringClass: 'ring-emerald-200 bg-emerald-50 text-emerald-700',
    softBg: 'bg-[#E2FAE2]',
    softBorder: 'border-emerald-200',
    textAccent: 'text-emerald-700',
    pillBg: 'bg-emerald-100 text-emerald-800',
    headerGradient: 'from-emerald-600 to-teal-500',
  },
  students: {
    label: 'Students',
    shortLabel: 'Students',
    badgeBg: 'bg-violet-600',
    dotHex: '#7C3AED',
    ringClass: 'ring-violet-200 bg-violet-50 text-violet-700',
    softBg: 'bg-[#E7E3FF]',
    softBorder: 'border-violet-200',
    textAccent: 'text-violet-700',
    pillBg: 'bg-violet-100 text-violet-800',
    headerGradient: 'from-violet-600 to-indigo-600',
  },
  teachers: {
    label: 'Teachers',
    shortLabel: 'Teachers',
    badgeBg: 'bg-indigo-600',
    dotHex: '#4F46E5',
    ringClass: 'ring-indigo-200 bg-indigo-50 text-indigo-700',
    softBg: 'bg-indigo-50/90',
    softBorder: 'border-indigo-200',
    textAccent: 'text-indigo-700',
    pillBg: 'bg-indigo-100 text-indigo-800',
    headerGradient: 'from-indigo-600 to-violet-600',
  },
  schedules: {
    label: 'Batches & Schedules',
    shortLabel: 'Schedules',
    badgeBg: 'bg-sky-600',
    dotHex: '#0284C7',
    ringClass: 'ring-sky-200 bg-sky-50 text-sky-700',
    softBg: 'bg-sky-50/90',
    softBorder: 'border-sky-200',
    textAccent: 'text-sky-700',
    pillBg: 'bg-sky-100 text-sky-800',
    headerGradient: 'from-sky-600 to-cyan-500',
  },
  attendance: {
    label: 'Daily Attendance',
    shortLabel: 'Attendance',
    badgeBg: 'bg-sky-500',
    dotHex: '#0EA5E9',
    ringClass: 'ring-sky-200 bg-sky-50 text-sky-700',
    softBg: 'bg-[#D9EFFF]',
    softBorder: 'border-sky-200',
    textAccent: 'text-sky-700',
    pillBg: 'bg-sky-100 text-sky-800',
    headerGradient: 'from-sky-600 to-blue-600',
  },
  fees: {
    label: 'Fees & Discounts',
    shortLabel: 'Fees',
    badgeBg: 'bg-orange-600',
    dotHex: '#EA580C',
    ringClass: 'ring-orange-200 bg-orange-50 text-orange-700',
    softBg: 'bg-[#FFE8DD]',
    softBorder: 'border-orange-200',
    textAccent: 'text-orange-700',
    pillBg: 'bg-orange-100 text-orange-800',
    headerGradient: 'from-orange-500 to-rose-500',
  },
  reports: {
    label: 'Tests & Report Cards',
    shortLabel: 'Tests & Reports',
    badgeBg: 'bg-amber-600',
    dotHex: '#D97706',
    ringClass: 'ring-amber-200 bg-amber-50 text-amber-700',
    softBg: 'bg-amber-50/90',
    softBorder: 'border-amber-200',
    textAccent: 'text-amber-700',
    pillBg: 'bg-amber-100 text-amber-800',
    headerGradient: 'from-amber-600 to-orange-500',
  },
};

export const THEME_PRESETS = {
  lumen: {
    id: 'lumen',
    name: 'Pastel Glass (Default)',
    canvasBg: '#F2F4FB',
    darkCanvasBg: '#070D19',
    ambientStyle:
      'radial-gradient(circle at 8% 12%, rgba(236, 218, 255, 0.72), transparent 42%), radial-gradient(circle at 92% 18%, rgba(203, 234, 255, 0.78), transparent 45%), radial-gradient(circle at 52% 94%, rgba(214, 247, 224, 0.65), transparent 48%), linear-gradient(135deg, #F6F5FC 0%, #EEF6FC 55%, #F4F9F7 100%)',
    darkAmbientStyle:
      'radial-gradient(circle at 10% 14%, rgba(124, 58, 237, 0.22), transparent 44%), radial-gradient(circle at 90% 18%, rgba(14, 165, 233, 0.16), transparent 46%), radial-gradient(circle at 50% 95%, rgba(16, 185, 129, 0.12), transparent 45%), linear-gradient(135deg, #070D19 0%, #0C1427 55%, #0F172A 100%)',
    brandPrimary: '#7C3AED',
    darkBrandPrimary: '#A78BFA',
    chartStroke: '#EA580C',
    bannerGradient: 'from-[#0F172A] via-[#1E293B] to-[#312E81]',
    swatch: ['#DDD6FE', '#BAE6FD', '#BBF7D0'],
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Mint',
    canvasBg: '#EDF7F3',
    darkCanvasBg: '#061310',
    ambientStyle:
      'radial-gradient(circle at 12% 14%, rgba(167, 243, 208, 0.68), transparent 42%), radial-gradient(circle at 88% 20%, rgba(186, 230, 253, 0.65), transparent 45%), linear-gradient(135deg, #EFFAF5 0%, #E8F6F8 100%)',
    darkAmbientStyle:
      'radial-gradient(circle at 12% 14%, rgba(16, 185, 129, 0.2), transparent 44%), radial-gradient(circle at 88% 20%, rgba(14, 165, 233, 0.14), transparent 46%), linear-gradient(135deg, #061310 0%, #0A1D1B 100%)',
    brandPrimary: '#059669',
    darkBrandPrimary: '#34D399',
    chartStroke: '#10B981',
    bannerGradient: 'from-[#064E3B] via-[#047857] to-[#0D9488]',
    swatch: ['#A7F3D0', '#059669', '#0F172A'],
  },
  indigo: {
    id: 'indigo',
    name: 'Royal Lavender',
    canvasBg: '#EEF0FB',
    darkCanvasBg: '#090A1A',
    ambientStyle:
      'radial-gradient(circle at 14% 12%, rgba(199, 210, 254, 0.78), transparent 42%), radial-gradient(circle at 86% 24%, rgba(233, 213, 255, 0.72), transparent 45%), linear-gradient(135deg, #F1F2FC 0%, #EDE9FE 100%)',
    darkAmbientStyle:
      'radial-gradient(circle at 14% 12%, rgba(99, 102, 241, 0.24), transparent 44%), radial-gradient(circle at 86% 24%, rgba(139, 92, 246, 0.18), transparent 45%), linear-gradient(135deg, #090A1A 0%, #11132B 100%)',
    brandPrimary: '#4F46E5',
    darkBrandPrimary: '#818CF8',
    chartStroke: '#818CF8',
    bannerGradient: 'from-[#1E1B4B] via-[#3730A3] to-[#6D28D9]',
    swatch: ['#C7D2FE', '#4F46E5', '#1E1B4B'],
  },
  sunset: {
    id: 'sunset',
    name: 'Warm Peach & Gold',
    canvasBg: '#FDF4EC',
    darkCanvasBg: '#130C09',
    ambientStyle:
      'radial-gradient(circle at 12% 15%, rgba(254, 215, 170, 0.72), transparent 42%), radial-gradient(circle at 90% 20%, rgba(254, 205, 211, 0.65), transparent 45%), linear-gradient(135deg, #FFF7ED 0%, #FDF2F8 100%)',
    darkAmbientStyle:
      'radial-gradient(circle at 12% 15%, rgba(234, 88, 12, 0.22), transparent 44%), radial-gradient(circle at 90% 20%, rgba(244, 63, 94, 0.14), transparent 45%), linear-gradient(135deg, #130C09 0%, #1C1110 100%)',
    brandPrimary: '#EA580C',
    darkBrandPrimary: '#FB923C',
    chartStroke: '#FB923C',
    bannerGradient: 'from-[#0F172A] via-[#7C2D12] to-[#EA580C]',
    swatch: ['#FED7AA', '#EA580C', '#0F172A'],
  },
};

export function getThemePreset(presetId, darkMode = false) {
  const base = THEME_PRESETS[presetId] || THEME_PRESETS.lumen;
  if (!darkMode) return base;
  return {
    ...base,
    canvasBg: base.darkCanvasBg,
    ambientStyle: base.darkAmbientStyle,
    brandPrimary: base.darkBrandPrimary,
  };
}
