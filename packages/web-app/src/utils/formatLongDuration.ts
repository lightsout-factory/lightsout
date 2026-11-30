import { formatDuration } from '@lightsout/shared';

interface Params {
	ms: number;
}

const minuteMs = 60_000;

const minutesPerHour = 60;

const minutesPerDay = 1_440;

const padded = ({ value }: { value: number }) => String(value).padStart(2, '0');

/**
 * A span too long to read in minutes, in the two largest units that fit:
 * `2h 07m`, `9d 21h`. Under an hour it reads as any run's duration does.
 */
export const formatLongDuration = ({ ms }: Params): string => {
	const minutes = Math.round(ms / minuteMs);

	if (minutes < minutesPerHour) {
		return formatDuration({ ms });
	}

	if (minutes < minutesPerDay) {
		return `${Math.floor(minutes / minutesPerHour)}h ${padded({ value: minutes % minutesPerHour })}m`;
	}

	return `${Math.floor(minutes / minutesPerDay)}d ${padded({ value: Math.floor((minutes % minutesPerDay) / minutesPerHour) })}h`;
};
