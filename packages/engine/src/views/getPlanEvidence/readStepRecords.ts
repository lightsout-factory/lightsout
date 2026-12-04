import { join } from 'node:path';
import { z } from 'zod';
import { readJsonlRecords } from '#src/common/json/readJsonlRecords.ts';
import { GateResult } from '#src/contracts/gates/GateResult.ts';
import { TestReviewRecord } from '#src/contracts/run/TestReviewRecord.ts';

/** One row of a run's command log: a check's result, with the step it ran under. */
const CommandLogRecord = GateResult.extend({ step: z.string().optional() });

export type CommandLogRecord = z.infer<typeof CommandLogRecord>;

interface Params {
	/** Absolute, as `resolveRunDir` answered it. */
	runDir: string;
}

/** The two logs a run keeps per step beyond its manifest: every check it executed and every test review it held. A log that is missing reads as empty. */
export const readStepRecords = async ({ runDir }: Params): Promise<{ commands: CommandLogRecord[]; reviews: TestReviewRecord[] }> => {
	const [commands, reviews] = await Promise.all([
		readJsonlRecords({ path: join(runDir, 'commands.jsonl'), schema: CommandLogRecord }),
		readJsonlRecords({ path: join(runDir, 'test-reviews.jsonl'), schema: TestReviewRecord }),
	]);

	return { commands, reviews };
};
