import { readFile } from 'node:fs/promises';
import { CliError, ExitCode } from './errors';
import { issueSchema, type Issue } from './schema';

export interface IssueRef {
  owner: string;
  repo: string;
  number: number;
}

const ISSUE_URL = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)\/?$/;
const ISSUE_NUMBER = /^#?(\d+)$/;
const REPO = /^([\w.-]+)\/([\w.-]+)$/;

/** Accepts a full issue URL, or an issue number together with `owner/repo`. */
export function parseIssueRef(input: string, repo?: string): IssueRef {
  const url = ISSUE_URL.exec(input);
  if (url) {
    return { owner: url[1]!, repo: url[2]!, number: Number(url[3]) };
  }

  const number = ISSUE_NUMBER.exec(input);
  if (number) {
    const repoMatch = repo ? REPO.exec(repo) : null;
    if (!repoMatch) {
      throw new CliError(
        `An issue number needs --repo owner/name (got "${repo ?? ''}").`,
        ExitCode.Usage,
      );
    }
    return { owner: repoMatch[1]!, repo: repoMatch[2]!, number: Number(number[1]) };
  }

  throw new CliError(
    `"${input}" is not an issue URL (https://github.com/owner/repo/issues/12) or number.`,
    ExitCode.Usage,
  );
}

export async function fetchIssue({ owner, repo, number }: IssueRef): Promise<Issue> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  // Optional: public issues work without a token, but a token raises the rate limit.
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const where = `${owner}/${repo}#${number}`;
  let response: Response;
  try {
    response = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${number}`, {
      headers,
    });
  } catch (error) {
    throw new CliError(`Could not reach GitHub: ${(error as Error).message}`, ExitCode.GitHub);
  }

  if (response.status === 404 || response.status === 410) {
    throw new CliError(
      `Issue ${where} not found. Check the number and that the repository is public.`,
      ExitCode.GitHub,
    );
  }
  if (response.status === 403 || response.status === 429) {
    throw new CliError(
      'GitHub rate limit reached. Wait a while, or set GITHUB_TOKEN to raise the limit.',
      ExitCode.GitHub,
    );
  }
  if (!response.ok) {
    throw new CliError(`GitHub answered ${response.status} for ${where}.`, ExitCode.GitHub);
  }

  const issue = parseIssue(await response.json(), where);
  // The issues endpoint also returns pull requests; those are not requirements.
  if (issue.pull_request !== undefined) {
    throw new CliError(`${where} is a pull request, not an issue.`, ExitCode.Usage);
  }
  return issue;
}

/** Loads an issue saved as JSON (same shape as the GitHub API), e.g. the samples. */
export async function readIssueFile(path: string): Promise<Issue> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch {
    throw new CliError(`Cannot read issue file "${path}".`, ExitCode.Usage);
  }
  try {
    return parseIssue(JSON.parse(text), path);
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError(`"${path}" is not valid JSON.`, ExitCode.Usage);
  }
}

function parseIssue(data: unknown, source: string): Issue {
  const result = issueSchema.safeParse(data);
  if (!result.success) {
    throw new CliError(`Unexpected issue data from ${source}.`, ExitCode.GitHub);
  }
  return result.data;
}
