import { describe, it, expect, beforeEach } from 'vitest';
import { usePlatformStore } from '../store/usePlatformStore';
import { appointmentFormSchema, wellnessHabitSchema } from '../schemas/platformSchemas';

describe('MeetPsychology Zustand Store', () => {
  beforeEach(() => {
    usePlatformStore.getState().resetFilters();
  });

  it('uzman filtrelerini ve favori listesini doğru yönetir', () => {
    const store = usePlatformStore.getState();
    store.setSearchQuery('Kaygı');
    store.setSelectedSpecialty('BDT');
    store.setSessionModeFilter('online');
    store.toggleFavorite('psy-101');

    expect(usePlatformStore.getState().searchQuery).toBe('Kaygı');
    expect(usePlatformStore.getState().selectedSpecialty).toBe('BDT');
    expect(usePlatformStore.getState().favoritePsychologistIds).toContain('psy-101');

    store.toggleFavorite('psy-101');
    expect(usePlatformStore.getState().favoritePsychologistIds).not.toContain('psy-101');
  });
});

describe('MeetPsychology Zod Şemaları', () => {
  it('randevu formunu doğrular', () => {
    const eksik = appointmentFormSchema.safeParse({
      psychologistId: '',
      date: '',
      time: '',
      mode: 'online',
    });
    expect(eksik.success).toBe(false);

    const gecerli = appointmentFormSchema.safeParse({
      psychologistId: 'psy-101',
      date: '2026-12-15',
      time: '14:30',
      mode: 'online',
      notes: 'İlk ön görüşme',
    });
    expect(gecerli.success).toBe(true);
  });

  it('İyi Oluş Panosu alışkanlık adını doğrular', () => {
    expect(wellnessHabitSchema.safeParse({ title: 'Su' }).success).toBe(false);
    expect(wellnessHabitSchema.safeParse({ title: '10 dakika nefes egzersizi' }).success).toBe(true);
  });
});
