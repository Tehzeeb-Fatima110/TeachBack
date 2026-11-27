import type { ClassmatePersonaId, TopicPreset } from '../types';

export const TOPIC_PRESETS: TopicPreset[] = [
  {
    id: 'bohr-effect',
    title: 'The Bohr Effect in Hemoglobin',
    subjectArea: 'Human Physiology',
    starterPrompt:
      'Active muscles produce more CO2 and lactic acid. Explain to me why that actually makes hemoglobin drop off more oxygen there instead of holding onto it.',
    openingConfusion:
      'Okay, I know hemoglobin carries oxygen from the lungs, right? But why doesn’t it just hold onto all four oxygen molecules equally everywhere in the body? How does working muscle tell it to let go?',
    seedConcepts: [
      'CO2 and Blood pH Drop',
      'Hydrogen Ion Binding',
      'Allosteric Shape Shift',
      'Oxygen Dissociation Curve Shift',
    ],
  },
  {
    id: 'https-handshake',
    title: 'How HTTPS & TLS Handshake Work',
    subjectArea: 'Computer Networks',
    starterPrompt:
      'Walk me through what happens between my browser and a bank website before a single password gets sent.',
    openingConfusion:
      'If my browser and the server have never met before, how can they agree on a secret encryption key in public without someone listening on the Wi-Fi copying the key?',
    seedConcepts: [
      'Asymmetric vs Symmetric Keys',
      'Certificate Authority Trust',
      'Session Key Exchange',
      'Why Symmetric Takes Over',
    ],
  },
  {
    id: 'inflation-rates',
    title: 'Why Central Banks Raise Interest Rates',
    subjectArea: 'Macroeconomics',
    starterPrompt:
      'Explain how raising a single benchmark interest rate cools down grocery or housing inflation.',
    openingConfusion:
      'Wait—if prices are already going up, wouldn’t making borrowing MORE expensive just force businesses to raise prices even higher to cover their loan costs?',
    seedConcepts: [
      'Cost of Borrowing & Credit',
      'Aggregate Demand Cooling',
      'Wage-Price Expectations',
      'Transmission Lag & Tradeoffs',
    ],
  },
  {
    id: 'crispr-cas9',
    title: 'CRISPR-Cas9 Gene Editing',
    subjectArea: 'Molecular Biology',
    starterPrompt:
      'Teach me how CRISPR finds one exact spot out of billions of DNA letters and edits it.',
    openingConfusion:
      'I keep hearing Cas9 is like molecular scissors, okay, cool—but how do scissors know which of the 3 billion DNA base pairs to cut without shredding the rest of the genome?',
    seedConcepts: [
      'Guide RNA Targeting',
      'PAM Sequence Requirement',
      'Double-Strand Break by Cas9',
      'Cellular Repair (NHEJ vs HDR)',
    ],
  },
  {
    id: 'bayes-theorem',
    title: 'Bayes’ Theorem & Base Rate Neglect',
    subjectArea: 'Probability & Statistics',
    starterPrompt:
      'Help me understand why a 99% accurate medical test can still mean I probably do NOT have the disease.',
    openingConfusion:
      'Wait, if a test is 99% accurate and I test positive, isn’t there just a 99% chance I have the condition? Where does the rest of the population even matter?',
    seedConcepts: [
      'Prior Probability (Base Rate)',
      'False Positive Volume',
      'Likelihood vs Posterior',
      'Natural Frequency Intuition',
    ],
  },
  {
    id: 'neural-backprop',
    title: 'Backpropagation in Neural Networks',
    subjectArea: 'Machine Learning',
    starterPrompt:
      'Explain how a neural network figures out which individual weights to blame when its prediction is wrong.',
    openingConfusion:
      'If a network has millions of weights across ten layers and only produces one wrong answer at the very end, how does a weight in layer 1 know whether to go up or down?',
    seedConcepts: [
      'Loss Function Error Signal',
      'Chain Rule of Calculus',
      'Gradient Descent Update Step',
      'Layer-by-Layer Credit Assignment',
    ],
  },
];

export interface PersonaMeta {
  id: ClassmatePersonaId;
  name: string;
  role: string;
  description: string;
}

export const CLASSMATE_PERSONAS: PersonaMeta[] = [
  {
    id: 'freshman',
    name: 'Alex',
    role: 'Lost Freshman',
    description: 'Asks "why?" whenever you skip a causal step or drop unexplained jargon.',
  },
  {
    id: 'skeptic',
    name: 'Sam',
    role: 'Skeptical Lab Partner',
    description: 'Tests edge cases and tries to break your explanation with counterexamples.',
  },
  {
    id: 'visual',
    name: 'Maya',
    role: 'Mechanism Learner',
    description: 'Asks what physically moves or changes so nothing stays abstract.',
  },
];
