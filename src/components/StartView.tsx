import { useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { TOPIC_PRESETS } from '../data/presets';
import type { TopicPreset } from '../types';

interface StartViewProps {
  onStartPreset: (preset: TopicPreset) => void;
  onStartCustomTopic: (topic: string, subjectArea: string) => void;
  onResumeActive?: () => void;
  activeTopicTitle?: string;
}

export function StartView({
  onStartPreset,
  onStartCustomTopic,
  onResumeActive,
  activeTopicTitle,
}: StartViewProps) {
  const [customTopic, setCustomTopic] = useState('');
  const [imgError, setImgError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTopic.trim()) return;
    onStartCustomTopic(customTopic.trim(), 'Custom Topic');
    setCustomTopic('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-14 py-4 sm:py-8">
      {/* Focused Hero: Instantly Explains What TeachBack Does & How To Use It */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#0F172A] leading-[1.15] tracking-tight [text-wrap:balance]">
              Teach it to an AI classmate to see what you actually know.
            </h1>
            <p className="text-base text-[#475569] leading-relaxed max-w-xl">
              Instead of reading explanations from a bot, <strong className="font-medium text-[#0F172A]">you do the teaching</strong>. Your classmate listens, asks follow-up questions whenever you skip a step, and highlights your blind spots.
            </p>
          </div>

          {/* Single Clear Input */}
          <form onSubmit={handleSubmit} className="space-y-3 pt-1">
            <label
              htmlFor="start-topic-input"
              className="block text-sm font-medium text-[#0F172A]"
            >
              What topic are you studying?
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="start-topic-input"
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="e.g., How photosynthesis works, Bayes’ theorem, HTTP..."
                className="flex-1 px-4 py-3 text-sm rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7]"
              />
              <button
                type="submit"
                disabled={!customTopic.trim()}
                className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl text-sm font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Start Teaching</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {onResumeActive && activeTopicTitle && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onResumeActive}
                className="text-sm font-medium text-[#0284C7] hover:text-[#0369A1] hover:underline cursor-pointer"
              >
                Or continue your current session: {activeTopicTitle} →
              </button>
            </div>
          )}
        </div>

        {/* Clean Editorial Illustration */}
        <div className="lg:col-span-5">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F1F5F9]">
            {!imgError ? (
              <img
                src="/src/assets/images/teachback_study_desk_1795690236540.jpg"
                alt="Study notebook with diagrams on a library table"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#64748B]">
                <BookOpen className="w-7 h-7 text-[#0284C7] mb-2" />
                <p className="text-sm font-medium text-[#0F172A]">TeachBack Study Desk</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Crystal-Clear 3-Step Guide */}
      <section
        aria-label="How it works"
        className="border-y border-[#E2E8F0] py-7 grid grid-cols-1 md:grid-cols-3 gap-8"
      >
        <div className="space-y-1">
          <div className="font-mono text-xs font-medium text-[#0284C7]">Step 01</div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Pick any topic
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Type a concept from class above, or click one of the starter topics below.
          </p>
        </div>

        <div className="space-y-1">
          <div className="font-mono text-xs font-medium text-[#0284C7]">Step 02</div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Explain it simply
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Your AI classmate acts confused and asks "why?" whenever you skip a link or use jargon.
          </p>
        </div>

        <div className="space-y-1">
          <div className="font-mono text-xs font-medium text-[#0284C7]">Step 03</div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            See your blind spots
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Watch the checklist track what is clear vs. shaky, then get a short debrief report.
          </p>
        </div>
      </section>

      {/* One-Click Starter Topics */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Try a starter topic in one click
            </h2>
            <p className="text-sm text-[#64748B] mt-0.5">
              Each opens with a question from your classmate — just reply in plain English.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TOPIC_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onStartPreset(preset)}
              className="text-left bg-white border border-[#E2E8F0] rounded-xl p-5 hover:border-[#0284C7] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#64748B]">
                  {preset.subjectArea}
                </p>
                <h3 className="font-display text-base font-semibold text-[#0F172A] group-hover:text-[#0284C7] transition-colors">
                  {preset.title}
                </h3>
                <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">
                  “{preset.openingConfusion}”
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
                <span>Teach this</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
