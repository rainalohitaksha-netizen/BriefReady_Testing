import { z } from 'zod';

/**
 * Strict Zod Schemas for Mode 3 Deep Analyzer
 * Ensures Gemini's structured output always matches expected fields and enums.
 */

export const StatusEnum = z.enum(['confirmed', 'unclear', 'missing']);
export const PriorityEnum = z.enum(['High', 'Medium', 'Low']);
export const CategoryEnum = z.enum([
  'Deliverables',
  'Features',
  'Timeline',
  'Budget',
  'Design & UX',
  'Technical & Hosting',
  'Responsibilities',
  'Scope'
]);

export const RawEvidenceItemSchema = z.object({
  id: z.string().min(1).max(128),
  category: CategoryEnum.catch('Scope'),
  title: z.string().min(1).max(300),
  status: StatusEnum,
  briefText: z.string().min(1).max(2000),
  evidenceQuote: z.string().max(1500).nullable().optional().default(null),
  whyUnclearOrMissing: z.string().max(1500).nullable().optional().default(null),
  question: z.string().max(1500).nullable().optional().default(null),
  priority: PriorityEnum.catch('Medium'),
  isDeliverable: z.boolean().default(false),
  deliverableName: z.string().max(300).nullable().optional().default(null),
  definitionOfDone: z.string().max(500).nullable().optional().transform((v) => v || 'To be confirmed')
});

export const PartAnalysisSchema = z.object({
  partIndex: z.number().int().min(1),
  sourceClause: z.string().min(1).max(2000),
  summary: z.string().min(1).max(1500),
  status: StatusEnum,
  relatedItemIds: z.array(z.string()).default([])
});

export const DeepAnalysisGeminiOutputSchema = z.object({
  projectTitle: z.string().min(1).max(300),
  items: z.array(RawEvidenceItemSchema).min(1).max(60),
  partByPart: z.array(PartAnalysisSchema).default([])
});

export const AnalyzeRequestInputSchema = z.object({
  originalRequest: z.string().trim().min(1, 'originalRequest is required').max(15000),
  customTitle: z.string().trim().max(120).optional()
});
