/** Exit codes let scripts tell apart what went wrong. */
export const ExitCode = {
  Unexpected: 1,
  Usage: 2,
  GitHub: 3,
  Model: 4,
} as const;

/**
 * An expected failure with a message written for the person running the CLI.
 * Anything that is not a CliError is a bug and is reported with its stack trace.
 */
export class CliError extends Error {
  constructor(
    message: string,
    readonly exitCode: number,
  ) {
    super(message);
    this.name = 'CliError';
  }
}
