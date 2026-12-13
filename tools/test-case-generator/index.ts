import 'dotenv/config';
import Anthropic from '@anthropic-ai/sdk';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, ExitCode } from './errors';
import { generateTestCases } from './generator';
import { fetchIssue, parseIssueRef, readIssueFile } from './github';
import { toMarkdown } from './render';

const USAGE = `Generate test cases from a GitHub issue with Claude.

Usage:
  npm run testgen -- <issue-url>
  npm run testgen -- <issue-number> --repo <owner/name>
  npm run testgen -- --file <issue.json>

Options:
  --repo <owner/name>  Repository for a bare issue number
  --file <path>        Read the issue from a JSON file instead of GitHub
  --out <dir>          Output folder (default: tools/test-case-generator/output)

Environment:
  ANTHROPIC_API_KEY    Required
  GITHUB_TOKEN         Optional, raises the GitHub rate limit`;

const DEFAULT_OUT_DIR = join('tools', 'test-case-generator', 'output');

async function main(): Promise<void> {
  // Every run calls a paid API, so this tool is never part of a pipeline.
  if (process.env.CI) {
    throw new CliError('The test case generator does not run in CI.', ExitCode.Usage);
  }

  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      repo: { type: 'string' },
      file: { type: 'string' },
      out: { type: 'string', default: DEFAULT_OUT_DIR },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help || (positionals.length === 0 && !values.file)) {
    console.log(USAGE);
    return;
  }

  // Checked before any network call, so a missing key fails fast and clearly.
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new CliError(
      'ANTHROPIC_API_KEY is not set. Add it to .env (see .env.example).',
      ExitCode.Usage,
    );
  }

  let issue;
  let outputName: string;
  if (values.file) {
    issue = await readIssueFile(values.file);
    outputName = basename(values.file, '.json');
  } else {
    const ref = parseIssueRef(positionals[0]!, values.repo);
    console.log(`Fetching ${ref.owner}/${ref.repo}#${ref.number} from GitHub...`);
    issue = await fetchIssue(ref);
    outputName = `${ref.owner}-${ref.repo}-issue-${ref.number}`;
  }

  console.log(`Generating test cases for "${issue.title}"...`);
  const suite = await generateTestCases(new Anthropic(), issue);

  await mkdir(values.out, { recursive: true });
  const jsonPath = join(values.out, `${outputName}.json`);
  const markdownPath = join(values.out, `${outputName}.md`);
  await writeFile(jsonPath, JSON.stringify(suite, null, 2) + '\n');
  await writeFile(markdownPath, toMarkdown(suite));

  console.log(`Wrote ${suite.testCases.length} test cases:\n  ${jsonPath}\n  ${markdownPath}`);
}

/** Turns SDK errors into messages a user can act on. Most specific class first. */
function explain(error: unknown): CliError | undefined {
  if (error instanceof CliError) return error;
  if (error instanceof Anthropic.AuthenticationError) {
    return new CliError('ANTHROPIC_API_KEY was rejected. Check the key.', ExitCode.Usage);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new CliError('Anthropic rate limit reached. Try again shortly.', ExitCode.Model);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new CliError('Could not reach the Anthropic API. Check the network.', ExitCode.Model);
  }
  if (error instanceof Anthropic.APIError) {
    return new CliError(`Anthropic API error ${error.status}: ${error.message}`, ExitCode.Model);
  }
  return undefined;
}

main().catch((error: unknown) => {
  const known = explain(error);
  if (known) {
    console.error(`Error: ${known.message}`);
    process.exitCode = known.exitCode;
  } else {
    console.error(error);
    process.exitCode = ExitCode.Unexpected;
  }
});
