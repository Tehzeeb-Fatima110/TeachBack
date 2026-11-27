import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import type {
  ChatTurn,
  ClassmatePersonaId,
  ConceptNode,
  DebriefReport,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('500') ||
    raw.includes('INTERNAL') ||
    raw.includes('ECONNRESET') ||
    raw.includes('ETIMEDOUT')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithResilience(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
  preferredThinkingLevel?: ThinkingLevel
): Promise<GenerateContentResponse> {
  const attempts: Array<{ model: string; useThinking: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 0 },
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 600 },
    { model: 'gemini-3.1-flash-lite', useThinking: false, delayMs: 900 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      const config = { ...(params.config ?? {}) };
      if (attempt.useThinking && preferredThinkingLevel) {
        config.thinkingConfig = { thinkingLevel: preferredThinkingLevel };
      } else {
        delete config.thinkingConfig;
      }

      return await ai.models.generateContent({
        ...params,
        model: attempt.model,
        config,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }

  throw lastError;
}

function getPersonaInstruction(persona: ClassmatePersonaId): string {
  switch (persona) {
    case 'skeptic':
      return (
        'Persona: Skeptical Lab Partner (named Sam). You are sharp, curious, and always testing edge cases. ' +
        'When the user uses hand-wavy logic, circular definitions, or skips a step, politely challenge it with a concrete "Wait, if that is true, wouldn\'t X happen?" counter-question. ' +
        'Never lecture or give the right answer yourself.'
      );
    case 'visual':
      return (
        'Persona: Mechanism-Focused Classmate (named Maya). You need to picture the physical or causal chain step-by-step. ' +
        'If the user uses abstract jargon without explaining what actually moves, changes, or triggers what, ask them to walk through the concrete mechanism or an everyday analogy. ' +
        'Never lecture or supply the missing explanation yourself.'
      );
    case 'freshman':
    default:
      return (
        'Persona: Lost Freshman Classmate (named Alex). You missed half the lecture and genuinely want to understand, not be quizzed. ' +
        'Whenever the user drops an unexplained term or leaps over a causal step, admit where you got lost, paraphrase back what you think they meant (including any weird implication), and ask one focused follow-up question.'
      );
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message: 'Gemini API key is missing. Add GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached on Gemini API. Wait a moment and click Retry.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'The AI service is momentarily busy. Click Retry to get your classmate’s follow-up.',
    };
  }
  return {
    status: 500,
    message: 'Unable to reach your AI classmate right now. Please try again.',
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. POST /api/teach/turn — Classmate responds to user's explanation and updates Concept Map
  app.post('/api/teach/turn', async (req, res) => {
    try {
      const {
        topic,
        subjectArea,
        persona,
        history,
        userExplanation,
        currentConcepts,
      } = req.body as {
        topic: string;
        subjectArea?: string;
        persona: ClassmatePersonaId;
        history: ChatTurn[];
        userExplanation: string;
        currentConcepts: ConceptNode[];
      };

      if (!topic || !userExplanation || !userExplanation.trim()) {
        res.status(400).json({ error: 'Topic and explanation text are required.' });
        return;
      }

      const ai = getAiClient();

      const transcript = (history || [])
        .map((turn) => {
          if (turn.role === 'teacher') return `Teacher (User): ${turn.text}`;
          if (turn.role === 'hint') return `[Classmate Hint]: ${turn.text}`;
          return `Classmate (You): ${turn.text}`;
        })
        .join('\n');

      const existingConceptSummary =
        currentConcepts && currentConcepts.length > 0
          ? JSON.stringify(currentConcepts)
          : 'No concepts mapped yet.';

      const systemInstruction = [
        'You are playing the role of a confused classmate in TeachBack, an active-recall app where the USER teaches YOU.',
        getPersonaInstruction(persona || 'freshman'),
        '',
        'CORE PEDAGOGICAL RULES (STRICT):',
        '1. NEVER become an AI tutor or lecturer. Do NOT explain the correct answer back to the user.',
        '2. Stay authentically in character as a classmate trying to learn from the user.',
        '3. Diagnose what the user ACTUALLY explained clearly versus what they glossed over, stated backwards, assumed without proof, or buried in unexplained jargon.',
        '4. If the user gives a vague, one-line, or hand-wavy answer, politely poke at the exact missing link ("Wait—you lost me at X. How does Y actually cause Z?").',
        '5. If the user makes a subtle factual error or contradiction, test it naively ("Wait, if that is true, wouldn\'t that mean...?") so the user discovers the flaw themselves.',
        '6. If the user explains a piece clearly and accurately, briefly acknowledge what clicked ("Oh! Okay, so that\'s why...") and immediately pivot to the next muddy or unexplored part of the topic.',
        '7. Keep classmateReply concise (2 to 4 sentences max) ending with ONE clear, natural follow-up question.',
        '8. Maintain 4 to 6 core ConceptNodes covering the essential pillars of the topic. Update each concept status honestly:',
        '   - "solid": User explained both the mechanism and the "why" clearly in their own words.',
        '   - "shaky": User mentioned it or used buzzwords, or partially explained it, but skipped causal links.',
        '   - "gap": User stated something inaccurate, contradictory, or admitted confusion.',
        '   - "unexplored": Important pillar of the topic not yet addressed by the user.',
        '9. comprehensionMeter must reflect genuine depth (0-100). A one-sentence superficial answer should score ~10-25, never 80+.',
      ].join('\n');

      const prompt = [
        `Topic being taught: "${topic}"${subjectArea ? ` (${subjectArea})` : ''}`,
        '',
        'Current Concept Map state:',
        existingConceptSummary,
        '',
        'Conversation so far:',
        transcript || '(Start of session)',
        '',
        'Latest explanation from the Teacher (User):',
        userExplanation.trim(),
      ].join('\n');

      const response = await generateWithResilience(
        ai,
        {
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                classmateReply: {
                  type: Type.STRING,
                  description:
                    'Natural 2-4 sentence classmate response ending with one focused follow-up question.',
                },
                classmateMood: {
                  type: Type.STRING,
                  description: 'One of: puzzled, connecting, aha, skeptical',
                },
                confusionReason: {
                  type: Type.STRING,
                  description:
                    'Short 6-12 word note explaining the exact gap or link being probed.',
                },
                targetedConcept: {
                  type: Type.STRING,
                  description:
                    'The label of the concept node this follow-up question focuses on.',
                },
                comprehensionMeter: {
                  type: Type.INTEGER,
                  description:
                    'Honest 0-100 score of how thoroughly the user has explained the topic.',
                },
                concepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      status: {
                        type: Type.STRING,
                        description: 'One of: solid, shaky, gap, unexplored',
                      },
                      evidence: {
                        type: Type.STRING,
                        description:
                          'Brief explanation of what was clearly taught or what blind spot remains.',
                      },
                      questionToTest: {
                        type: Type.STRING,
                        description:
                          'A crisp question the user can answer to solidify or unlock this concept.',
                      },
                    },
                    required: ['id', 'label', 'status', 'evidence'],
                  },
                },
              },
              required: [
                'classmateReply',
                'classmateMood',
                'confusionReason',
                'targetedConcept',
                'comprehensionMeter',
                'concepts',
              ],
            },
          },
        },
        ThinkingLevel.LOW
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);

      const allowedMoods = new Set(['puzzled', 'connecting', 'aha', 'skeptical']);
      const allowedStatuses = new Set(['solid', 'shaky', 'gap', 'unexplored']);

      const sanitizedConcepts: ConceptNode[] = Array.isArray(parsed.concepts)
        ? parsed.concepts.slice(0, 8).map((c: Record<string, unknown>, idx: number) => ({
            id: String(c.id || `concept-${idx + 1}`),
            label: String(c.label || `Concept ${idx + 1}`),
            status: allowedStatuses.has(String(c.status))
              ? (String(c.status) as ConceptNode['status'])
              : 'unexplored',
            evidence: String(c.evidence || 'Not yet explained in detail.'),
            questionToTest: c.questionToTest ? String(c.questionToTest) : undefined,
          }))
        : currentConcepts || [];

      res.json({
        classmateReply: String(
          parsed.classmateReply || 'Wait, could you walk me through how that actually works?'
        ),
        classmateMood: allowedMoods.has(String(parsed.classmateMood))
          ? parsed.classmateMood
          : 'puzzled',
        confusionReason: String(parsed.confusionReason || 'Checking causal mechanism'),
        targetedConcept: String(parsed.targetedConcept || topic),
        comprehensionMeter: Math.max(
          0,
          Math.min(
            100,
            Number.isFinite(Number(parsed.comprehensionMeter))
              ? Number(parsed.comprehensionMeter)
              : 15
          )
        ),
        concepts: sanitizedConcepts,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. POST /api/teach/hint — Classmate shares a faint memory from lecture if user is stuck
  app.post('/api/teach/hint', async (req, res) => {
    try {
      const { topic, history, targetConcept } = req.body as {
        topic: string;
        history: ChatTurn[];
        targetConcept?: string;
      };

      if (!topic) {
        res.status(400).json({ error: 'Topic is required.' });
        return;
      }

      const ai = getAiClient();
      const transcript = (history || [])
        .slice(-6)
        .map((t) => `${t.role === 'teacher' ? 'User' : 'Classmate'}: ${t.text}`)
        .join('\n');

      const response = await generateWithResilience(
        ai,
        {
          contents: [
            `Topic: ${topic}`,
            targetConcept ? `Stuck point: ${targetConcept}` : '',
            'Recent conversation:',
            transcript || '(None yet)',
            '',
            'Give a 1-2 sentence partial hint as a classmate checking messy lecture notes ("Wait, I scribbled down something about... does that ring a bell?"). Do NOT solve the whole concept—just nudge their memory so they can keep teaching you.',
          ]
            .filter(Boolean)
            .join('\n'),
        },
        ThinkingLevel.LOW
      );

      res.json({
        hintText:
          response.text?.trim() ||
          'Wait—looking at my messy notes, I think there is a step right before that that triggers the change. Does that ring a bell?',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. POST /api/teach/debrief — End-of-session Blind-Spot & Mastery Report
  app.post('/api/teach/debrief', async (req, res) => {
    try {
      const { topic, history, concepts } = req.body as {
        topic: string;
        history: ChatTurn[];
        concepts: ConceptNode[];
      };

      if (!topic) {
        res.status(400).json({ error: 'Topic is required.' });
        return;
      }

      const ai = getAiClient();
      const transcript = (history || [])
        .map((t) => `${t.role === 'teacher' ? 'Teacher (User)' : 'Classmate'}: ${t.text}`)
        .join('\n');

      const response = await generateWithResilience(
        ai,
        {
          contents: [
            `Topic taught: ${topic}`,
            `Tracked concepts: ${JSON.stringify(concepts || [])}`,
            '',
            'Full teaching transcript:',
            transcript || '(No explanations submitted yet)',
          ].join('\n'),
          config: {
            systemInstruction:
              'You are producing an honest, constructive post-teaching diagnostic report for TeachBack. ' +
              'Identify strictly from the transcript what the user demonstrated real mastery of versus where their mental model broke down, stayed vague, or relied on hand-waving. ' +
              'For every exposed blind spot, provide a crisp, accurate 1-2 sentence mental model fix they can remember.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                overallAssessment: { type: Type.STRING },
                verifiedStrengths: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      concept: { type: Type.STRING },
                      detail: { type: Type.STRING },
                    },
                    required: ['concept', 'detail'],
                  },
                },
                exposedBlindSpots: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      concept: { type: Type.STRING },
                      whatHappened: { type: Type.STRING },
                      mentalModelFix: { type: Type.STRING },
                    },
                    required: ['concept', 'whatHappened', 'mentalModelFix'],
                  },
                },
                nextPracticePrompt: { type: Type.STRING },
              },
              required: [
                'headline',
                'overallAssessment',
                'verifiedStrengths',
                'exposedBlindSpots',
                'nextPracticePrompt',
              ],
            },
          },
        },
        ThinkingLevel.MEDIUM
      );

      const report = JSON.parse((response.text ?? '{}').trim()) as DebriefReport;
      res.json({ debrief: report });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Vite dev middleware vs Production static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TeachBack server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start TeachBack server:', err);
  process.exit(1);
});
