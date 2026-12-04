import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from '@jest/globals';
import { readStepRecords } from '#src/views/getPlanEvidence/readStepRecords.ts';

const command = { step: 'verify-implement', kind: 'check', group: 'root', command: 'pnpm check', exitCode: 0 };

const review = { checkpoint: 'verify-implement', at: '2026-01-01T00:05:00.000Z', verdicts: [], rejections: [] };

const setupRunDir = ({ files }: { files: Record<string, string> }) => {
	const runDir = mkdtempSync(join(tmpdir(), 'lightsout-step-records-'));

	for (const [name, text] of Object.entries(files)) {
		writeFileSync(join(runDir, name), text);
	}

	return { runDir };
};

describe('readStepRecords', () => {
	test('reads every check a run executed and every test review it held, leaving out a line that will not parse', async () => {
		const { runDir } = setupRunDir({
			files: { 'commands.jsonl': `${JSON.stringify(command)}\nnot json\n`, 'test-reviews.jsonl': `${JSON.stringify(review)}\n` },
		});

		const records = await readStepRecords({ runDir });

		expect(records).toStrictEqual({ commands: [command], reviews: [review] });
	});

	test('reads a run that kept neither log as holding nothing', async () => {
		const { runDir } = setupRunDir({ files: {} });

		const records = await readStepRecords({ runDir });

		expect(records).toStrictEqual({ commands: [], reviews: [] });
	});
});
