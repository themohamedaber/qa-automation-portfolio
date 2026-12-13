import { z } from 'zod';

/** A GitHub issue, reduced to the fields the generator needs. */
export const issueSchema = z.object({
  number: z.number().int(),
  title: z.string(),
  body: z.string().nullable(),
  html_url: z.string(),
  pull_request: z.unknown().optional(),
});
export type Issue = z.infer<typeof issueSchema>;

const priority = z.enum(['High', 'Medium', 'Low']);
const testType = z.enum(['positive', 'negative', 'edge']);

/**
 * What the model must return. The API enforces this shape (structured outputs),
 * so the response is always parseable JSON with exactly these fields.
 * IDs are not part of it: the CLI numbers test cases itself so they are stable.
 */
export const modelOutputSchema = z.object({
  assumptions: z
    .array(z.string())
    .describe('Gaps or ambiguities in the issue and what was assumed for each.'),
  testCases: z.array(
    z.object({
      title: z.string().describe('Reads like a specification, e.g. "Expired card is declined".'),
      preconditions: z.array(z.string()),
      steps: z.array(z.string()),
      expectedResult: z.string(),
      priority,
      type: testType,
    }),
  ),
});
export type ModelOutput = z.infer<typeof modelOutputSchema>;

export type TestCase = { id: string } & ModelOutput['testCases'][number];

export interface TestSuite {
  source: { title: string; url: string };
  model: string;
  generatedAt: string;
  assumptions: string[];
  testCases: TestCase[];
}
