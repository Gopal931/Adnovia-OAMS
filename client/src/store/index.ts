import { create } from "zustand";
import { persist } from "zustand/middleware";

type FilterType = Record<string, unknown>;

interface FilterStore {
	filters: Record<string, FilterType>;
	activeStages: Record<string, number>;
	setFilters: (key: string, newFilters: FilterType) => void;
	resetFilters: (key: string) => void;
	setActiveStage: (campaignId: string, stage: number) => void;
}

export const useFilterStore = create<FilterStore>()(
	persist(
		set => ({
			filters: {},
			activeStages: {},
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
			setActiveStage: (campaignId, stage) =>
				set(state => ({
					activeStages: {
						...state.activeStages,
						[campaignId]: stage,
					},
				})),
		}),
		{ name: "OAMS-filters" }
	)
);
