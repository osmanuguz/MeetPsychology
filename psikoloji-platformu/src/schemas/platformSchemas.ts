import { z } from 'zod';

export const appointmentFormSchema = z.object({
  psychologistId: z.string().min(1, 'Lütfen bir uzman seçin'),
  date: z.string().min(8, 'Geçerli bir randevu tarihi seçin'),
  time: z.string().min(4, 'Geçerli bir saat seçin'),
  mode: z.enum(['online', 'in_person']),
  notes: z.string().trim().max(400, 'Not en fazla 400 karakter olabilir').optional().default(''),
});

export const wellnessHabitSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Alışkanlık adı en az 3 karakter olmalıdır')
    .max(80, 'Alışkanlık adı en fazla 80 karakter olabilir'),
});

export const gratitudeEntrySchema = z.object({
  text: z
    .string()
    .trim()
    .min(5, 'Şükran notu en az 5 karakter olmalıdır')
    .max(500, 'Şükran notu en fazla 500 karakter olabilir'),
});

export type AppointmentFormValues = z.infer<typeof appointmentFormSchema>;
export type WellnessHabitFormValues = z.infer<typeof wellnessHabitSchema>;
export type GratitudeEntryFormValues = z.infer<typeof gratitudeEntrySchema>;
