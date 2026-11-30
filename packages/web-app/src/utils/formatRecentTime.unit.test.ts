import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { formatRecentTime } from '#src/utils/formatRecentTime.ts';

// Built from local wall-clock parts, so each instant reads the same local time
// whatever time zone the suite runs in.
const setupClock = () => {
	jest.useFakeTimers({ now: new Date(2026, 10, 30, 12, 0) });
};

const cases = [
	{ at: new Date(2026, 10, 27, 12, 34), expected: '27 Nov, 12:34 PM' },
	{ at: new Date(2026, 0, 3, 9, 5), expected: '3 Jan, 9:05 AM' },
	{ at: new Date(2025, 11, 31, 23, 59), expected: '31 Dec 2025, 11:59 PM' },
];

describe('formatRecentTime', () => {
	afterEach(() => {
		jest.useRealTimers();
	});

	test.each(cases)('says the year only when it is not this one: $expected', ({ at, expected }) => {
		setupClock();

		expect(formatRecentTime({ iso: at.toISOString() })).toBe(expected);
	});
});
