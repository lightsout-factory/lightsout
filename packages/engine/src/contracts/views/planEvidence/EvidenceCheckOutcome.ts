/** How one execution of a repository check ended, as a plan's evidence summary states it. */
export const EvidenceCheckOutcome = {
	Passed: 'passed',
	/** A non-zero exit, a crash or a timeout. */
	Failed: 'failed',
	/** The check had nothing in scope to run against. */
	Skipped: 'skipped',
} as const;

export type EvidenceCheckOutcome = (typeof EvidenceCheckOutcome)[keyof typeof EvidenceCheckOutcome];
