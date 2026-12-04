interface Params {
	prUrl: string;
}

/** A pull request is named by its number when the address ends in one, and by the words otherwise. */
export const pullRequestName = ({ prUrl }: Params): string => {
	const number = /\/pull\/(\d+)\/?$/.exec(prUrl)?.[1];

	return number === undefined ? 'Pull request' : `Pull request #${number}`;
};
