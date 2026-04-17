import { create } from "zustand";
import { persist } from "zustand/middleware";

type FilterType = Record<string, unknown>;

interface FilterStore {
	filters: Record<string, FilterType>;
	setFilters: (key: string, newFilters: FilterType) => void;
	resetFilters: (key: string) => void;
}

export const useFilterStore = create<FilterStore>()(
	persist(
		set => ({
			filters: {},
			setFilters: (key, newFilters) =>
				set(state => ({
					filters: {
						...state.filters,
						[key]: {
							...(state.filters[key] || {}),
							...newFilters,
						},
					},
				})),
			resetFilters: key =>
				set(state => {
					const updated = { ...state.filters };
					delete updated[key];
					return { filters: updated };
				}),
		}),
		{ name: "app-filters" }
	)
);
