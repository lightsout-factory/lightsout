import { describe, expect, test } from '@jest/globals';
import { formatDuration } from '@lightsout/shared';
import { formatLongDuration } from '#src/utils/formatLongDuration.ts';

const minuteMs = 60_000;

const cases = [
	{ ms: 30 * minuteMs, expected: formatDuration({ ms: 30 * minuteMs }) },
	{ ms: 127 * minuteMs, expected: '2h 07m' },
	{ ms: 120 * minuteMs + 18_000, expected: '2h 00m' },
	{ ms: (237 * 60 + 47) * minuteMs, expected: '9d 21h' },
];

describe('formatLongDuration', () => {
	test.each(cases)('reads a span in the two largest units that fit, and one under an hour as a run duration', ({ ms, expected }) => {
		const text = formatLongDuration({ ms });

		expect(text).toBe(expected);
	});
});
