import { CheckCircle2, AlertCircle, RotateCcw, ArrowRight } from 'lucide-react';
import type { DebriefReport } from '../types';

interface DebriefViewProps {
  topic: string;
  comprehensionMeter: number;
  report: DebriefReport;
  onContinueTeaching: () => void;
  onPracticeGap: (prompt: string) => void;
}

export function DebriefView({
  topic,
  comprehensionMeter,
  report,
  onContinueTeaching,
  onPracticeGap,
}: DebriefViewProps) {
  return (
    <div className="max-w-4xl mx-auto bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 border-b border-[#F1F5F9] pb-8">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#64748B]">
            Your Teaching Report · {topic}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] leading-tight [text-wrap:balance]">
            {report.headline}
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed pt-1">
            {report.overallAssessment}
          </p>
        </div>

        <div className="shrink-0 sm:text-right">
          <span className="text-xs font-medium text-[#64748B] block">Understanding</span>
          <span className="font-mono text-3xl font-semibold tabular-nums text-[#0F172A]">
            {comprehensionMeter}%
          </span>
        </div>
      </div>

      {/* Blind Spots First (Most Valuable Feedback) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#DC2626]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>What You Need to Tighten Up</span>
        </div>

        {report.exposedBlindSpots.length === 0 ? (
          <p className="text-sm text-[#64748B] leading-relaxed">
            Your explanation held up across every angle tested. Try switching to Sam (Skeptical) to test tougher edge cases.
          </p>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {report.exposedBlindSpots.map((spot, idx) => (
              <div key={idx} className="py-5 first:pt-2 last:pb-0 space-y-2.5">
                <h3 className="text-base font-semibold text-[#0F172A]">{spot.concept}</h3>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {spot.whatHappened}
                </p>
                <p className="text-sm text-[#0F172A] bg-[#F8FAFC] rounded-xl p-4 leading-relaxed">
                  <span className="font-semibold text-[#0284C7]">Key idea to remember: </span>
                  {spot.mentalModelFix}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Verified Strengths */}
      <section className="space-y-4 pt-4 border-t border-[#F1F5F9]">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#059669]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>What You Explained Clearly</span>
        </div>

        {report.verifiedStrengths.length === 0 ? (
          <p className="text-sm text-[#64748B] leading-relaxed">
            Keep going — explain one piece step by step so your classmate can verify it.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {report.verifiedStrengths.map((item, idx) => (
              <div key={idx} className="space-y-1">
                <h3 className="text-sm font-semibold text-[#0F172A]">{item.concept}</h3>
                <p className="text-sm text-[#475569] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Footer Actions */}
      <div className="pt-6 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-[#475569] max-w-xl">
          <span className="font-medium text-[#0F172A]">Try explaining next: </span>
          {report.nextPracticePrompt}
        </p>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onContinueTeaching}
            className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Back to Chat</span>
          </button>
          <button
            type="button"
            onClick={() => onPracticeGap(report.nextPracticePrompt)}
            className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Practice This Gap</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
