interface Params {
	/** An evidence table, or anything holding one. */
	within: Element;
}

/** Each row of an evidence table as its name, its result and its detail. */
export const readEvidenceRows = ({ within }: Params) =>
	Array.from(within.querySelectorAll('th[scope="row"]')).map((header) => {
		const [name, detail] = Array.from(header.children).map((part) => part.textContent);

		return [name ?? '', header.nextElementSibling?.textContent ?? '', detail ?? ''];
	});
