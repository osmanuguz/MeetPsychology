import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SessionMode } from '../types/platform';

interface PlatformUiState {
  searchQuery: string;
  selectedSpecialty: string;
  sessionModeFilter: SessionMode | 'all';
  favoritePsychologistIds: string[];
  setSearchQuery: (q: string) => void;
  setSelectedSpecialty: (spec: string) => void;
  setSessionModeFilter: (mode: SessionMode | 'all') => void;
  toggleFavorite: (id: string) => void;
  resetFilters: () => void;
}

export const usePlatformStore = create<PlatformUiState>()(
  persist(
    (set) => ({
      searchQuery: '',
      selectedSpecialty: 'Tümü',
      sessionModeFilter: 'all',
      favoritePsychologistIds: [],
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setSelectedSpecialty: (selectedSpecialty) => set({ selectedSpecialty }),
      setSessionModeFilter: (sessionModeFilter) => set({ sessionModeFilter }),
      toggleFavorite: (id) =>
        set((state) => ({
          favoritePsychologistIds: state.favoritePsychologistIds.includes(id)
            ? state.favoritePsychologistIds.filter((item) => item !== id)
            : [...state.favoritePsychologistIds, id],
        })),
      resetFilters: () =>
        set({
          searchQuery: '',
          selectedSpecialty: 'Tümü',
          sessionModeFilter: 'all',
        }),
    }),
    {
      name: 'meetpsychology-ui-store-v1',
      partialize: (s) => ({ favoritePsychologistIds: s.favoritePsychologistIds }),
    }
  )
);
