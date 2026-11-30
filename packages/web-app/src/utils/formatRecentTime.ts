import { format } from 'date-fns';

interface Params {
	/** An ISO instant, as the engine records every time. */
	iso: string;
}

/** The reader's own clock for a list of recent events: the year is said only when it is not this one, where it would otherwise mislead. */
export const formatRecentTime = ({ iso }: Params): string => {
	const at = new Date(iso);

	return format(at, at.getFullYear() === new Date().getFullYear() ? 'd MMM, h:mm a' : 'd MMM yyyy, h:mm a');
};
