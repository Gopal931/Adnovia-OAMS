import { useCallback, useMemo } from "react";
import { useFilterStore } from "../store/index";

export function usePageFilters<T extends Record<string, unknown>>(
	key: string,
	defaultFilters: T
) {
	const { filters, setFilters, resetFilters } = useFilterStore();

	const pageFilters = useMemo((): T => {
		return (filters[key] as T) ?? defaultFilters;
	}, [filters, key, defaultFilters]);

	const setPageFilters = useCallback(
		(newFilters: Partial<T>) => {
			setFilters(key, newFilters as Record<string, unknown>);
		},
		[key, setFilters]
	);

	const resetPageFilters = useCallback(() => {
		resetFilters(key);
	}, [key, resetFilters]);

	return {
		filters: pageFilters,
		setFilters: setPageFilters,
		resetFilters: resetPageFilters,
	};
}
