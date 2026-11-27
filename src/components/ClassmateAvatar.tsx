import type { ClassmateMood } from '../types';

interface ClassmateAvatarProps {
  mood: ClassmateMood;
  name: string;
}

const MOOD_META: Record<
  ClassmateMood,
  { label: string; textClass: string; surfaceClass: string }
> = {
  puzzled: {
    label: 'Confused — needs a clearer step',
    textClass: 'text-[#B45309]',
    surfaceClass: 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]',
  },
  skeptical: {
    label: 'Questioning an edge case',
    textClass: 'text-[#B91C1C]',
    surfaceClass: 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]',
  },
  connecting: {
    label: 'Starting to follow along',
    textClass: 'text-[#0369A1]',
    surfaceClass: 'bg-[#F0F9FF] border-[#BAE6FD] text-[#0284C7]',
  },
  aha: {
    label: 'Got it — moving to next piece',
    textClass: 'text-[#047857]',
    surfaceClass: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669]',
  },
};

export function ClassmateAvatar({ mood, name }: ClassmateAvatarProps) {
  const meta = MOOD_META[mood] || MOOD_META.puzzled;

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-200 ${meta.surfaceClass}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 36 36"
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="18" cy="18" r="13.5" />
          <circle cx="13.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="22.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
          {mood === 'puzzled' && (
            <>
              <path d="M11.5 11.5l3.5-.8" />
              <path d="M21 11.5l3.5.8" />
              <path d="M14.5 23c1.5-1.3 3.2-1.3 4.5 0s2.2.8 3 0" />
            </>
          )}
          {mood === 'skeptical' && (
            <>
              <path d="M11 12h4.5" />
              <path d="M20.5 11l4 1" />
              <path d="M14.5 23h7" />
            </>
          )}
          {mood === 'connecting' && (
            <path d="M14 22.5c1.5 1 6.5 1 8 0" />
          )}
          {mood === 'aha' && (
            <path d="M13 21.5c1.6 2.6 8.4 2.6 10 0" />
          )}
        </svg>
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-[#0F172A] truncate">
          {name}
        </div>
        <div className={`text-xs font-medium truncate ${meta.textClass}`}>
          {meta.label}
        </div>
      </div>
    </div>
  );
}
