import { describe, expect, test } from '@jest/globals';
import { PlanWorkspaceView } from '@lightsout/engine/contracts';
import { render, screen } from '@testing-library/react';
import { BrainstormTab } from '#src/features/workOrders/components/planTabs/BrainstormTab.tsx';

const notesText = 'Recency beats relevance for this audience.';
const question = 'Which order do results come in?';

const brainstormDecisions = {
	planName: '001-ranking',
	decisions: [{ source: 'Brainstorm', question, options: 'newest / best match', choice: 'newest', rationale: 'readers want news' }],
};

const view = PlanWorkspaceView.pick({ notesText: true, brainstormDecisions: true });

const setupBrainstormTab = ({ workspace = {} }: { workspace?: Record<string, unknown> } = {}) => {
	render(<BrainstormTab workspace={view.parse(workspace)} />);
};

const drawn = () => ({
	notes: screen.queryAllByText(notesText).length,
	question: screen.queryAllByText(question).length,
	empty: screen.queryAllByText(/no brainstorm notes/i).length,
	tables: screen.queryAllByRole('table').length,
});

describe('BrainstormTab', () => {
	test('shows the notes and then what was settled in the brainstorm', () => {
		setupBrainstormTab({ workspace: { notesText, brainstormDecisions } });

		expect(drawn()).toStrictEqual({ notes: 1, question: 1, empty: 0, tables: 1 });
	});

	test('says there are no notes and draws no table when brainstorming wrote nothing', () => {
		setupBrainstormTab();

		expect(drawn()).toStrictEqual({ notes: 0, question: 0, empty: 1, tables: 0 });
	});
});
