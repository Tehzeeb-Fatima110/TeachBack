export type ClassmatePersonaId = 'freshman' | 'skeptic' | 'visual';

export type ClassmateMood = 'puzzled' | 'connecting' | 'aha' | 'skeptical';

export type ConceptStatus = 'solid' | 'shaky' | 'gap' | 'unexplored';

export interface ConceptNode {
  id: string;
  label: string;
  status: ConceptStatus;
  evidence: string;
  questionToTest?: string;
}

export interface ChatTurn {
  id: string;
  role: 'teacher' | 'classmate' | 'hint';
  text: string;
  timestamp: string;
  mood?: ClassmateMood;
  confusionReason?: string;
  targetedConcept?: string;
}

export interface DebriefReport {
  headline: string;
  overallAssessment: string;
  verifiedStrengths: Array<{
    concept: string;
    detail: string;
  }>;
  exposedBlindSpots: Array<{
    concept: string;
    whatHappened: string;
    mentalModelFix: string;
  }>;
  nextPracticePrompt: string;
}

export interface TeachSession {
  id: string;
  topic: string;
  subjectArea: string;
  persona: ClassmatePersonaId;
  createdAt: string;
  updatedAt: string;
  turns: ChatTurn[];
  concepts: ConceptNode[];
  comprehensionMeter: number;
  debrief?: DebriefReport;
}

export interface TopicPreset {
  id: string;
  title: string;
  subjectArea: string;
  starterPrompt: string;
  openingConfusion: string;
  seedConcepts: string[];
}
