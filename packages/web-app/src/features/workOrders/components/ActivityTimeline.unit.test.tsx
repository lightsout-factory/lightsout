import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { WorkOrderEventKind } from '@lightsout/engine/contracts';
import { render, screen, within } from '@testing-library/react';
import { ActivityTimeline } from '#src/features/workOrders/components/ActivityTimeline.tsx';

type Props = Parameters<typeof ActivityTimeline>[0];

/** The clock stands in late November 2026, so an event of that year reads without its year. */
const setupActivityTimeline = ({ history, prUrl }: Props) => {
	jest.useFakeTimers({ now: new Date(2026, 10, 30, 12, 0) });
	render(<ActivityTimeline history={history} prUrl={prUrl} />);

	const section = screen.getByRole('heading', { level: 2, name: 'Activity' }).closest('section') as HTMLElement;

	return {
		section,
		text: section.textContent ?? '',
		events: within(section)
			.queryAllByRole('listitem')
			.map((event) => event.textContent),
	};
};

// Built from local wall-clock parts, so each instant reads the same local time
// whatever time zone the suite runs in.
const added = { at: new Date(2026, 10, 18, 9, 5).toISOString(), kind: WorkOrderEventKind.PlanAdded, detail: 'plan 001-search-basics was added' };

const mergeCommit = '8967a2a80df00bdaf1d8aeef3ca09c91919fac34';

const shipped = {
	at: new Date(2026, 10, 19, 14, 30).toISOString(),
	kind: WorkOrderEventKind.Shipped,
	detail: `shipped as ${mergeCommit} with 001-search-basics`,
	planIds: ['001-search-basics'],
	mergeCommit,
};

const titleCases = [
	{ kind: WorkOrderEventKind.PlanAdded, title: 'Plan added' },
	{ kind: WorkOrderEventKind.PlanRetitled, title: 'Plan retitled' },
	{ kind: WorkOrderEventKind.PlanExcluded, title: 'Plan excluded' },
	{ kind: WorkOrderEventKind.ModeChanged, title: 'Mode changed' },
	{ kind: WorkOrderEventKind.ShipRequested, title: 'Ship requested' },
	{ kind: WorkOrderEventKind.ShipRequestWithdrawn, title: 'Ship request withdrawn' },
	{ kind: WorkOrderEventKind.HandBuiltShipAuthorized, title: 'Hand-built ship authorized' },
	{ kind: WorkOrderEventKind.HandBuiltShipAuthorizationWithdrawn, title: 'Hand-built ship authorization withdrawn' },
	{ kind: WorkOrderEventKind.Shipped, title: 'Work order shipped' },
];

describe('ActivityTimeline', () => {
	afterEach(() => {
		jest.useRealTimers();
	});

	test("lists the record newest first under a count, the ship by its pull request and short commit, and an event naming no plans by the record's own sentence", () => {
		const { section, text, events } = setupActivityTimeline({ history: [added, shipped], prUrl: 'https://github.com/acme/search/pull/7' });

		expect({
			counted: text.includes('2 events'),
			events,
			pullRequest: within(section).getByRole('link', { name: 'Pull request #7' }).getAttribute('href'),
			fullCommit: within(section).getByTitle(mergeCommit).textContent,
		}).toStrictEqual({
			counted: true,
			events: ['Work order shipped19 Nov, 2:30 PMPull request #78967a2a', 'Plan added18 Nov, 9:05 AMplan 001-search-basics was added'],
			pullRequest: 'https://github.com/acme/search/pull/7',
			fullCommit: '8967a2a',
		});
	});

	test('names the plans an event concerns in place of its sentence, and a ship with no pull request by its commit alone', () => {
		const { section, events } = setupActivityTimeline({
			history: [{ ...added, planIds: ['001-search-basics', '002-ranking'] }, shipped],
		});

		expect({ events, links: within(section).queryAllByRole('link').length }).toStrictEqual({
			events: ['Work order shipped19 Nov, 2:30 PM8967a2a', 'Plan added18 Nov, 9:05 AM001-search-basics, 002-ranking'],
			links: 0,
		});
	});

	test('says the year of an event from another year', () => {
		const { events } = setupActivityTimeline({ history: [{ ...added, at: new Date(2025, 11, 31, 23, 59).toISOString() }] });

		expect(events).toStrictEqual(['Plan added31 Dec 2025, 11:59 PMplan 001-search-basics was added']);
	});

	test.each(titleCases)('titles a $kind event "$title"', ({ kind, title }) => {
		const { section, text } = setupActivityTimeline({ history: [{ ...added, kind }] });

		expect({ title: within(section).getByText(title).tagName, counted: text.includes('1 event') && !text.includes('1 events') }).toStrictEqual({
			title: 'P',
			counted: true,
		});
	});

	test('says nothing is recorded yet, with no count, for an empty record', () => {
		const { text, events } = setupActivityTimeline({ history: [] });

		expect({ empty: /nothing recorded yet/i.test(text), counted: /events?/.test(text), items: events.length }).toStrictEqual({
			empty: true,
			counted: false,
			items: 0,
		});
	});
});
