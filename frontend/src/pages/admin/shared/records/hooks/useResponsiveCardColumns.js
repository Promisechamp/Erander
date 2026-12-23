import { useCallback, useState } from "react";

const DEFAULT_COLUMNS = {
	phone: 1,
	tablet: 3,
	pc: 6,
	desktop: 8,
};

function normalizeColumns(values = {}) {
	return Object.fromEntries(
		Object.entries(DEFAULT_COLUMNS).map(([screen, fallback]) => {
			const value = Number(values[screen] ?? fallback);
			return [
				screen,
				Math.min(8, Math.max(1, Number.isFinite(value) ? Math.floor(value) : fallback)),
			];
		}),
	);
}

function readColumns(storageKey) {
	try {
		const saved = localStorage.getItem(storageKey);
		return saved ? normalizeColumns(JSON.parse(saved)) : { ...DEFAULT_COLUMNS };
	} catch {
		return { ...DEFAULT_COLUMNS };
	}
}

/** Persists the card grid's responsive column counts for an admin record view. */
export default function useResponsiveCardColumns(storageKey) {
	const [columns, setColumns] = useState(() => readColumns(storageKey));

	const updateColumns = useCallback(
		(nextColumns) => {
			const normalized = normalizeColumns(nextColumns);
			setColumns(normalized);
			try {
				localStorage.setItem(storageKey, JSON.stringify(normalized));
			} catch {
				// Keep the updated preference for the current session.
			}
		},
		[storageKey],
	);

	return { columns, updateColumns };
}
