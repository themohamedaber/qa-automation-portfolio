import { AxeBuilder } from '@axe-core/playwright';
import { test as pagesTest } from './pages';

type AxeViolation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

/** WCAG 2.1 level A and AA rules, plus axe's best-practice rules. */
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'];

/** Only these impact levels fail a test. Lower ones are reported, not enforced. */
const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

interface ViolationSummary {
  rule: string;
  impact: string;
  description: string;
  elements: string[];
}

type A11yFixtures = {
  /**
   * Scans the current page with axe, attaches the full results to the test report
   * and returns only serious and critical violations.
   */
  scanForBlockingViolations: () => Promise<ViolationSummary[]>;
};

function summarize(violation: AxeViolation): ViolationSummary {
  return {
    rule: violation.id,
    impact: violation.impact ?? 'unknown',
    description: violation.help,
    elements: violation.nodes.map((node) => node.target.join(' ')),
  };
}

export const test = pagesTest.extend<A11yFixtures>({
  scanForBlockingViolations: async ({ page }, use, testInfo) => {
    await use(async () => {
      const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();

      await testInfo.attach('axe-results.json', {
        body: JSON.stringify(results, null, 2),
        contentType: 'application/json',
      });

      const isBlocking = (v: AxeViolation) => BLOCKING_IMPACTS.has(v.impact ?? '');
      const blocking = results.violations.filter(isBlocking).map(summarize);
      const nonBlocking = results.violations.filter((v) => !isBlocking(v)).map(summarize);

      // Lower-impact findings show up as annotations in the HTML report.
      for (const violation of nonBlocking) {
        testInfo.annotations.push({
          type: `a11y ${violation.impact}`,
          description: `${violation.rule}: ${violation.description}`,
        });
      }

      return blocking;
    });
  },
});

export { expect } from '@playwright/test';
