import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Lightbulb,
  Trash2,
  ArrowRight,
  AlertCircle,
  MessageSquare,
  ArrowLeft,
} from 'lucide-react';
import { CLASSMATE_PERSONAS, TOPIC_PRESETS } from './data/presets';
import { ClassmateAvatar } from './components/ClassmateAvatar';
import { ConceptDeck } from './components/ConceptDeck';
import { DebriefView } from './components/DebriefView';
import { StartView } from './components/StartView';
import type {
  ChatTurn,
  ClassmateMood,
  ClassmatePersonaId,
  ConceptNode,
  DebriefReport,
  TeachSession,
  TopicPreset,
} from './types';

type ActiveTab = 'start' | 'teach' | 'saved' | 'guide';

const STORAGE_KEY = 'teachback_sessions_v1';

function createSessionFromPreset(
  preset: TopicPreset,
  persona: ClassmatePersonaId = 'freshman'
): TeachSession {
  const now = new Date().toISOString();
  return {
    id: `tb-${Date.now()}`,
    topic: preset.title,
    subjectArea: preset.subjectArea,
    persona,
    createdAt: now,
    updatedAt: now,
    comprehensionMeter: 0,
    concepts: preset.seedConcepts.map((label, i) => ({
      id: `seed-${i + 1}`,
      label,
      status: 'unexplored',
      evidence: 'Not covered yet.',
    })),
    turns: [
      {
        id: `turn-init-${Date.now()}`,
        role: 'classmate',
        text: preset.openingConfusion,
        timestamp: now,
        mood: 'puzzled',
        confusionReason: preset.starterPrompt,
        targetedConcept: preset.seedConcepts[0],
      },
    ],
  };
}

function createCustomSession(
  topic: string,
  subjectArea: string,
  persona: ClassmatePersonaId = 'freshman'
): TeachSession {
  const now = new Date().toISOString();
  return {
    id: `tb-${Date.now()}`,
    topic,
    subjectArea,
    persona,
    createdAt: now,
    updatedAt: now,
    comprehensionMeter: 0,
    concepts: [],
    turns: [
      {
        id: `turn-init-${Date.now()}`,
        role: 'classmate',
        text: `I’ve been trying to wrap my head around "${topic}" and I’m lost. Pretend I missed class—how would you explain it to me from the beginning?`,
        timestamp: now,
        mood: 'puzzled',
        confusionReason: `Waiting for your opening explanation of ${topic}.`,
        targetedConcept: topic,
      },
    ],
  };
}

function loadSavedSessions(): TeachSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [sessions, setSessions] = useState<TeachSession[]>(() => {
    const saved = loadSavedSessions();
    if (saved.length > 0) return saved;
    return [createSessionFromPreset(TOPIC_PRESETS[0], 'freshman')];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const saved = loadSavedSessions();
    return saved.length > 0 ? saved[0].id : sessions[0].id;
  });

  // Always land on the clear Start view so first-time users immediately see what the app does and how to begin
  const [activeTab, setActiveTab] = useState<ActiveTab>('start');
  const [showDebrief, setShowDebrief] = useState(false);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isGettingHint, setIsGettingHint] = useState(false);
  const [isGeneratingDebrief, setIsGeneratingDebrief] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedReplyText, setFailedReplyText] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [sessions]);

  useEffect(() => {
    if (activeTab === 'teach' && !showDebrief) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeSession?.turns.length, activeTab, showDebrief, errorMsg, isSending]);

  const updateActiveSession = (updater: (prev: TeachSession) => TeachSession) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? updater(s) : s))
    );
  };

  const activePersonaMeta = useMemo(
    () =>
      CLASSMATE_PERSONAS.find((p) => p.id === activeSession.persona) ??
      CLASSMATE_PERSONAS[0],
    [activeSession.persona]
  );

  const latestClassmateTurn = useMemo(() => {
    const classmateTurns = activeSession.turns.filter((t) => t.role === 'classmate');
    return classmateTurns[classmateTurns.length - 1];
  }, [activeSession.turns]);

  const currentMood: ClassmateMood = latestClassmateTurn?.mood ?? 'puzzled';
  const teacherTurnCount = activeSession.turns.filter((t) => t.role === 'teacher').length;
  const hasSavedProgress = sessions.some((s) =>
    s.turns.some((t) => t.role === 'teacher')
  );

  const handlePersonaChange = (persona: ClassmatePersonaId) => {
    if (persona === activeSession.persona) return;
    updateActiveSession((s) => ({
      ...s,
      persona,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSendExplanation = async (overrideText?: string, isRetry = false) => {
    const text = (overrideText ?? draft).trim();
    if (!text || isSending) return;

    setErrorMsg(null);
    setFailedReplyText(null);
    if (!overrideText && !isRetry) setDraft('');

    let historyBeforeLatest = activeSession.turns;
    let nextHistory = activeSession.turns;

    if (!isRetry) {
      const teacherTurn: ChatTurn = {
        id: `turn-t-${Date.now()}`,
        role: 'teacher',
        text,
        timestamp: new Date().toISOString(),
      };
      nextHistory = [...activeSession.turns, teacherTurn];

      updateActiveSession((s) => ({
        ...s,
        turns: nextHistory,
        debrief: undefined,
        updatedAt: new Date().toISOString(),
      }));
    } else {
      // On retry, the latest teacher message is already at the end of turns
      historyBeforeLatest = activeSession.turns.slice(0, -1);
      nextHistory = activeSession.turns;
    }

    setIsSending(true);
    try {
      const res = await fetch('/api/teach/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: activeSession.topic,
          subjectArea: activeSession.subjectArea,
          persona: activeSession.persona,
          history: historyBeforeLatest,
          userExplanation: text,
          currentConcepts: activeSession.concepts,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Classmate failed to respond.');
      }

      const classmateTurn: ChatTurn = {
        id: `turn-c-${Date.now()}`,
        role: 'classmate',
        text: data.classmateReply,
        timestamp: new Date().toISOString(),
        mood: data.classmateMood,
        confusionReason: data.confusionReason,
        targetedConcept: data.targetedConcept,
      };

      updateActiveSession((s) => ({
        ...s,
        turns: [...nextHistory, classmateTurn],
        concepts: data.concepts,
        comprehensionMeter: data.comprehensionMeter,
        updatedAt: new Date().toISOString(),
      }));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach the server.'
      );
      setFailedReplyText(text);
    } finally {
      setIsSending(false);
    }
  };

  const handleGetHint = async () => {
    if (isGettingHint || isSending) return;
    setErrorMsg(null);
    setIsGettingHint(true);
    try {
      const res = await fetch('/api/teach/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: activeSession.topic,
          history: activeSession.turns,
          targetConcept: latestClassmateTurn?.targetedConcept,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not retrieve a hint.');
      }

      const hintTurn: ChatTurn = {
        id: `turn-h-${Date.now()}`,
        role: 'hint',
        text: data.hintText,
        timestamp: new Date().toISOString(),
      };

      updateActiveSession((s) => ({
        ...s,
        turns: [...s.turns, hintTurn],
        updatedAt: new Date().toISOString(),
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch hint.');
    } finally {
      setIsGettingHint(false);
    }
  };

  const handleGenerateDebrief = async () => {
    if (isGeneratingDebrief || teacherTurnCount === 0) return;
    setErrorMsg(null);
    setIsGeneratingDebrief(true);
    try {
      const res = await fetch('/api/teach/debrief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: activeSession.topic,
          history: activeSession.turns,
          concepts: activeSession.concepts,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate debrief.');
      }

      const debrief = data.debrief as DebriefReport;
      updateActiveSession((s) => ({
        ...s,
        debrief,
        updatedAt: new Date().toISOString(),
      }));
      setShowDebrief(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not build debrief report.'
      );
    } finally {
      setIsGeneratingDebrief(false);
    }
  };

  const handleFocusConcept = (concept: ConceptNode) => {
    setShowDebrief(false);
    setActiveTab('teach');
    const starter = `About "${concept.label}": `;
    setDraft((prev) => (prev.trim() ? prev : starter));
    setTimeout(() => {
      composerRef.current?.focus();
    }, 50);
  };

  const handleStartPreset = (preset: TopicPreset) => {
    const created = createSessionFromPreset(
      preset,
      activeSession?.persona || 'freshman'
    );
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);
    setShowDebrief(false);
    setErrorMsg(null);
    setFailedReplyText(null);
    setDraft('');
    setActiveTab('teach');
    setTimeout(() => composerRef.current?.focus(), 80);
  };

  const handleStartCustomTopic = (topic: string, subjectArea: string) => {
    const created = createCustomSession(
      topic,
      subjectArea,
      activeSession?.persona || 'freshman'
    );
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);
    setShowDebrief(false);
    setErrorMsg(null);
    setFailedReplyText(null);
    setDraft('');
    setActiveTab('teach');
    setTimeout(() => composerRef.current?.focus(), 80);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== id);
      if (filtered.length === 0) {
        const fallback = createSessionFromPreset(TOPIC_PRESETS[0], 'freshman');
        setActiveSessionId(fallback.id);
        return [fallback];
      }
      if (activeSessionId === id) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBFD] text-[#0F172A]">
      {/* Minimal 3-Zone Top Bar */}
      <header className="bg-white/90 backdrop-blur-sm border-b border-[#E2E8F0] sticky top-0 z-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('start')}
            className="font-display text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            TeachBack
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium"
          >
            {(
              [
                { id: 'start', label: 'Start' },
                { id: 'teach', label: 'Teach' },
                { id: 'saved', label: 'Saved' },
                { id: 'guide', label: 'How It Works' },
              ] as const
            ).map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#0284C7] text-[#0F172A]'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('start')}
              className="py-2 px-4 rounded-xl text-sm font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Topic
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden border-t border-[#F1F5F9] px-4 flex items-center gap-6 overflow-x-auto text-xs font-medium">
          {(
            [
              { id: 'start', label: 'Start' },
              { id: 'teach', label: 'Teach' },
              { id: 'saved', label: 'Saved' },
              { id: 'guide', label: 'How It Works' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-2.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'border-[#0284C7] text-[#0F172A]'
                  : 'border-transparent text-[#64748B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {activeTab === 'start' && (
          <StartView
            onStartPreset={handleStartPreset}
            onStartCustomTopic={handleStartCustomTopic}
            onResumeActive={
              hasSavedProgress
                ? () => {
                    setShowDebrief(false);
                    setActiveTab('teach');
                  }
                : undefined
            }
            activeTopicTitle={activeSession?.topic}
          />
        )}

        {activeTab === 'teach' && (
          <div className="space-y-6">
            {/* Calm Top Context Bar */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('start')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Change topic</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeSession.subjectArea}</span>
                </button>
                <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-[#0F172A] leading-tight truncate">
                  {activeSession.topic}
                </h1>
              </div>

              {/* Clean Segmented Classmate Picker */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                <span className="text-xs font-medium text-[#64748B]">
                  Who you’re teaching:
                </span>
                <div
                  role="group"
                  aria-label="Select classmate style"
                  className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-xl border border-[#E2E8F0]"
                >
                  {CLASSMATE_PERSONAS.map((persona) => {
                    const selected = activeSession.persona === persona.id;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        onClick={() => handlePersonaChange(persona.id)}
                        title={persona.description}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selected
                            ? 'bg-white text-[#0F172A] shadow-sm'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        {persona.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                  <span>{errorMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="text-xs font-semibold text-[#991B1B] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {showDebrief && activeSession.debrief ? (
              <DebriefView
                topic={activeSession.topic}
                comprehensionMeter={activeSession.comprehensionMeter}
                report={activeSession.debrief}
                onContinueTeaching={() => setShowDebrief(false)}
                onPracticeGap={(prompt) => {
                  setShowDebrief(false);
                  setDraft(prompt);
                  setTimeout(() => composerRef.current?.focus(), 60);
                }}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Zone: Calm Teaching Conversation */}
                <section className="lg:col-span-7 xl:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl flex flex-col min-h-[540px] max-h-[calc(100vh-215px)]">
                  {/* Classmate Status Bar */}
                  <div className="px-6 py-4 border-b border-[#F1F5F9] flex items-center justify-between gap-4">
                    <ClassmateAvatar
                      mood={currentMood}
                      name={`${activePersonaMeta.name} · ${activePersonaMeta.role}`}
                    />
                    <span className="hidden sm:inline text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                      {teacherTurnCount} {teacherTurnCount === 1 ? 'reply' : 'replies'}
                    </span>
                  </div>

                  {/* Onboarding Hint Inside Chat Before First Reply */}
                  {teacherTurnCount === 0 && (
                    <div className="px-6 py-3 bg-[#F8FAFC] border-b border-[#F1F5F9] text-xs text-[#475569]">
                      <strong className="font-medium text-[#0F172A]">Your turn:</strong> Read {activePersonaMeta.name}’s question below and reply as if you’re explaining it to a friend.
                    </div>
                  )}

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
                    {activeSession.turns.map((turn) => {
                      if (turn.role === 'teacher') {
                        return (
                          <div key={turn.id} className="flex justify-end">
                            <div className="max-w-[82%] bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl rounded-br-sm px-4 py-3.5 text-[15px] text-[#0F172A] leading-relaxed">
                              <p className="whitespace-pre-wrap">{turn.text}</p>
                            </div>
                          </div>
                        );
                      }

                      if (turn.role === 'hint') {
                        return (
                          <div key={turn.id} className="flex justify-start">
                            <div className="max-w-[84%] bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-4 py-3 text-sm text-[#78350F] leading-relaxed">
                              <span className="font-semibold block text-xs mb-1">
                                Hint from {activePersonaMeta.name}’s notes
                              </span>
                              <p className="whitespace-pre-wrap">{turn.text}</p>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={turn.id} className="flex justify-start">
                          <div className="max-w-[85%] bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl rounded-bl-sm px-5 py-4 text-[15px] text-[#0F172A] leading-relaxed">
                            <p className="whitespace-pre-wrap">{turn.text}</p>
                          </div>
                        </div>
                      );
                    })}

                    {isSending && (
                      <div className="flex justify-start">
                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-4 py-3 text-sm text-[#64748B]">
                          {activePersonaMeta.name} is thinking about what you said...
                        </div>
                      </div>
                    )}

                    {!isSending &&
                      activeSession.turns[activeSession.turns.length - 1]?.role === 'teacher' && (
                        <div className="flex justify-start">
                          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-4 py-3 text-sm text-[#78350F] flex flex-wrap items-center gap-3">
                            <span>
                              {errorMsg
                                ? errorMsg
                                : `${activePersonaMeta.name} didn’t get a chance to reply yet.`}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleSendExplanation(
                                  failedReplyText ||
                                    activeSession.turns[activeSession.turns.length - 1].text,
                                  true
                                )
                              }
                              className="py-1.5 px-3 rounded-lg text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Get {activePersonaMeta.name}’s Reply
                            </button>
                          </div>
                        </div>
                      )}

                    <div ref={chatEndRef} />
                  </div>

                  {/* Minimal Composer */}
                  <div className="p-4 sm:p-5 border-t border-[#F1F5F9] bg-white rounded-b-2xl space-y-3">
                    <label htmlFor="teaching-input" className="sr-only">
                      Write your explanation
                    </label>
                    <textarea
                      id="teaching-input"
                      ref={composerRef}
                      rows={3}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendExplanation();
                        }
                      }}
                      placeholder={`Explain it to ${activePersonaMeta.name} in simple words... (Enter to send)`}
                      className="w-full resize-none rounded-xl border border-[#CBD5E1] bg-[#FAFBFD] px-4 py-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] transition-colors"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={handleGetHint}
                          disabled={isGettingHint || isSending}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Lightbulb className="w-3.5 h-3.5 text-[#D97706]" />
                          <span>
                            {isGettingHint ? 'Checking notes...' : 'Stuck? Get a hint'}
                          </span>
                        </button>
                        {activeSession.debrief && (
                          <button
                            type="button"
                            onClick={() => setShowDebrief(true)}
                            className="text-xs font-medium text-[#0284C7] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            View report
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSendExplanation()}
                        disabled={!draft.trim() || isSending}
                        className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-sm font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>Send</span>
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </section>

                {/* Right Zone: Minimal Concept Checklist */}
                <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-22">
                  <ConceptDeck
                    concepts={activeSession.concepts}
                    comprehensionMeter={activeSession.comprehensionMeter}
                    hasTeacherTurns={teacherTurnCount > 0}
                    isGeneratingDebrief={isGeneratingDebrief}
                    onFocusConcept={handleFocusConcept}
                    onGenerateDebrief={handleGenerateDebrief}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'saved' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
                Saved Sessions
              </h1>
              <p className="text-sm text-[#64748B] mt-1">
                Pick up any topic where you left off.
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl divide-y divide-[#F1F5F9]">
              {sessions.map((session) => {
                const count = session.turns.filter((t) => t.role === 'teacher').length;
                const personaName =
                  CLASSMATE_PERSONAS.find((p) => p.id === session.persona)?.name ??
                  'Alex';
                const dateLabel = new Date(session.updatedAt).toLocaleDateString(
                  undefined,
                  { month: 'short', day: 'numeric' }
                );

                return (
                  <div
                    key={session.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFBFD] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                        <span>{session.subjectArea}</span>
                        <span aria-hidden="true">·</span>
                        <span>Classmate: {personaName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{count} replies</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{session.comprehensionMeter}% clear</span>
                        <span aria-hidden="true">·</span>
                        <span>{dateLabel}</span>
                      </div>
                      <h2 className="font-display text-base font-semibold text-[#0F172A] truncate">
                        {session.topic}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(session.id);
                          setShowDebrief(false);
                          setActiveTab('teach');
                        }}
                        className="inline-flex items-center gap-1.5 py-2 px-4 rounded-xl text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Resume</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(session.id)}
                        aria-label={`Delete ${session.topic}`}
                        className="p-2 rounded-xl text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'guide' && (
          <div className="max-w-3xl mx-auto space-y-10 py-4">
            <div className="space-y-3">
              <h1 className="font-display text-3xl font-semibold text-[#0F172A] [text-wrap:balance]">
                How TeachBack works
              </h1>
              <p className="text-base text-[#475569] leading-relaxed">
                Most study apps explain things to you, which creates the illusion that you understand. TeachBack flips the roles: you explain a concept, and the AI plays a confused classmate who asks probing follow-up questions until your real gaps show up.
              </p>
            </div>

            <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
              <div className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4 font-display text-base font-semibold text-[#0F172A]">
                  01. Choose what to teach
                </div>
                <p className="sm:col-span-8 text-sm text-[#475569] leading-relaxed">
                  Enter any topic from your notes or pick a starter topic. Your classmate immediately tells you where they’re confused.
                </p>
              </div>

              <div className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4 font-display text-base font-semibold text-[#0F172A]">
                  02. Answer their questions
                </div>
                <p className="sm:col-span-8 text-sm text-[#475569] leading-relaxed">
                  Explain things in plain words. If you skip a causal step or hide behind jargon, your classmate will politely interrupt and ask "wait, why does that happen?"
                </p>
              </div>

              <div className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4 font-display text-base font-semibold text-[#0F172A]">
                  03. Review your blind spots
                </div>
                <p className="sm:col-span-8 text-sm text-[#475569] leading-relaxed">
                  The Concept Checklist on the right marks which ideas are Clear vs. Shaky. When you’re ready, click “See My Blind Spots” for a short summary of what to fix.
                </p>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setActiveTab('start')}
                className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-sm font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] transition-colors cursor-pointer"
              >
                <span>Pick a Topic to Teach</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
