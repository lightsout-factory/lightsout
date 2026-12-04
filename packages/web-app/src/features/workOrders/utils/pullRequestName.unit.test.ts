import { describe, expect, test } from '@jest/globals';
import { pullRequestName } from '#src/features/workOrders/utils/pullRequestName.ts';

const cases = [
	{ prUrl: 'https://github.com/acme/search/pull/7', expected: 'Pull request #7' },
	{ prUrl: 'https://github.com/acme/search/pull/184/', expected: 'Pull request #184' },
	{ prUrl: 'https://code.acme.test/search/changes/ranking', expected: 'Pull request' },
];

describe('pullRequestName', () => {
	test.each(cases)('names $prUrl "$expected"', ({ prUrl, expected }) => {
		expect(pullRequestName({ prUrl })).toBe(expected);
	});
});
