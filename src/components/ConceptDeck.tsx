import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  CircleDashed,
  ArrowRight,
  FileText,
} from 'lucide-react';
import type { ConceptNode, ConceptStatus } from '../types';

interface ConceptDeckProps {
  concepts: ConceptNode[];
  comprehensionMeter: number;
  hasTeacherTurns: boolean;
  isGeneratingDebrief: boolean;
  onFocusConcept: (concept: ConceptNode) => void;
  onGenerateDebrief: () => void;
}

const STATUS_META: Record<
  ConceptStatus,
  {
    label: string;
    textColor: string;
    icon: typeof CheckCircle2;
  }
> = {
  solid: {
    label: 'Clear',
    textColor: 'text-[#059669]',
    icon: CheckCircle2,
  },
  shaky: {
    label: 'Needs depth',
    textColor: 'text-[#D97706]',
    icon: AlertTriangle,
  },
  gap: {
    label: 'Blind spot',
    textColor: 'text-[#DC2626]',
    icon: HelpCircle,
  },
  unexplored: {
    label: 'Not covered yet',
    textColor: 'text-[#64748B]',
    icon: CircleDashed,
  },
};

export function ConceptDeck({
  concepts,
  comprehensionMeter,
  hasTeacherTurns,
  isGeneratingDebrief,
  onFocusConcept,
  onGenerateDebrief,
}: ConceptDeckProps) {
  const solidCount = concepts.filter((c) => c.status === 'solid').length;

  return (
    <aside className="bg-white border border-[#E2E8F0] rounded-2xl flex flex-col">
      {/* Header & Clean Progress */}
      <div className="p-6 border-b border-[#F1F5F9]">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Concept Checklist
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Updates automatically as you explain
            </p>
          </div>
          <span className="font-mono text-lg font-semibold tabular-nums text-[#0F172A]">
            {comprehensionMeter}%
          </span>
        </div>

        <div className="mt-4 h-1.5 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0284C7] transition-all duration-300 ease-out rounded-full"
            style={{ width: `${Math.max(3, comprehensionMeter)}%` }}
          />
        </div>

        {concepts.length > 0 && (
          <p className="mt-2.5 text-xs text-[#64748B] tabular-nums">
            {solidCount} of {concepts.length} key ideas explained clearly
          </p>
        )}
      </div>

      {/* Minimal Concept Rows */}
      <div className="divide-y divide-[#F1F5F9] max-h-[380px] overflow-y-auto">
        {concepts.length === 0 ? (
          <div className="p-6 text-sm text-[#64748B] leading-relaxed">
            Once you send your first explanation, TeachBack breaks your topic into core ideas and marks which ones are clear vs. shaky.
          </div>
        ) : (
          concepts.map((concept) => {
            const meta = STATUS_META[concept.status] || STATUS_META.unexplored;
            const StatusIcon = meta.icon;

            return (
              <div key={concept.id} className="px-6 py-4 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <StatusIcon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${meta.textColor}`}
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-[#0F172A] leading-snug">
                        {concept.label}
                      </h3>
                      <span className={`text-xs font-medium ${meta.textColor}`}>
                        {meta.label}
                      </span>
                    </div>
                  </div>

                  {concept.status !== 'solid' && (
                    <button
                      type="button"
                      onClick={() => onFocusConcept(concept)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:text-[#0369A1] whitespace-nowrap shrink-0 py-1 px-2 rounded-md hover:bg-[#F0F9FF] transition-colors cursor-pointer"
                    >
                      <span>Explain</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {hasTeacherTurns && (
                  <p className="text-xs text-[#64748B] leading-relaxed pl-6">
                    {concept.evidence}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Debrief CTA */}
      <div className="p-5 border-t border-[#F1F5F9] bg-[#FAFBFD] rounded-b-2xl space-y-2">
        <button
          type="button"
          onClick={onGenerateDebrief}
          disabled={!hasTeacherTurns || isGeneratingDebrief}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>
            {isGeneratingDebrief ? 'Building Report...' : 'See My Blind Spots'}
          </span>
        </button>
        <p className="text-[11px] text-[#64748B] text-center">
          {hasTeacherTurns
            ? 'Summarizes what you nailed and what needs work.'
            : 'Send at least 1 explanation to unlock your report.'}
        </p>
      </div>
    </aside>
  );
}
