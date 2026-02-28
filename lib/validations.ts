import { z } from "zod";

const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const registerSchema = z
  .object({
    email: z.string().email("Geçerli bir e-posta girin"),
    password: z.string().min(6, "Şifre en az 6 karakter olmalı"),
    facilityName: z.string().min(2, "Tesis adı zorunlu"),
    openingTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
    closingTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
    slotMinutes: z.coerce.number().int().refine((v) => [30, 60, 90, 120].includes(v), {
      message: "Slot süresi 30/60/90/120 olmalı",
    }),
    firstPitchName: z.string().min(2, "İlk saha adı zorunlu"),
    firstPitchPrice: z.coerce.number().int().min(0, "Fiyat negatif olamaz"),
  })
  .refine((data) => data.openingTime < data.closingTime, {
    message: "Açılış saati kapanıştan küçük olmalı",
    path: ["closingTime"],
  });

export const loginSchema = z.object({
  email: z.string().email("Geçerli bir e-posta girin"),
  password: z.string().min(6, "Şifre en az 6 karakter olmalı"),
});

export const createReservationSchema = z.object({
  pitchId: z.string().uuid("Geçersiz saha"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Geçersiz tarih"),
  startTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
  slotCount: z.coerce.number().int().min(1, "En az 1 slot seçin"),
  name: z.string().min(2, "Müşteri adı zorunlu"),
  phone: z.string().optional().or(z.literal("")),
  totalPrice: z.coerce.number().int().min(0),
  deposit: z.coerce.number().int().min(0),
  note: z.string().optional().or(z.literal("")),
});

export const updateReservationSchema = z.object({
  groupId: z.string().uuid("Geçersiz rezervasyon"),
  pitchId: z.string().uuid("Geçersiz saha"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Geçersiz tarih"),
  startTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
  slotCount: z.coerce.number().int().min(1, "En az 1 slot seçin"),
  name: z.string().min(2, "Müşteri adı zorunlu"),
  phone: z.string().optional().or(z.literal("")),
  totalPrice: z.coerce.number().int().min(0),
  deposit: z.coerce.number().int().min(0),
  note: z.string().optional().or(z.literal("")),
});

export const cancelReservationSchema = z.object({
  groupId: z.string().uuid("Geçersiz rezervasyon"),
});

export const markAttendanceSchema = z.object({
  groupId: z.string().uuid("Geçersiz rezervasyon"),
  attendanceStatus: z.enum(["PENDING", "ARRIVED", "NO_SHOW"]),
});

export const createExpenseSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Geçersiz tarih"),
  category: z.string().min(2, "Kategori en az 2 karakter olmalı"),
  amount: z.coerce.number().int().min(0, "Tutar negatif olamaz"),
  note: z.string().optional().or(z.literal("")),
});

export const deleteExpenseSchema = z.object({
  expenseId: z.string().uuid("Geçersiz gider"),
});

export const createPriceRuleSchema = z
  .object({
    pitchId: z.string().uuid("Geçersiz saha"),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
    endTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
    hourlyPrice: z.coerce.number().int().min(0, "Fiyat negatif olamaz"),
  })
  .refine((data) => data.startTime < data.endTime, {
    message: "Başlangıç saati bitişten küçük olmalı",
    path: ["endTime"],
  });

export const deletePriceRuleSchema = z.object({
  ruleId: z.string().uuid("Geçersiz fiyat kuralı"),
});

export const reportRangeSchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((data) => data.startDate <= data.endDate, {
    message: "Başlangıç tarihi bitiş tarihinden büyük olamaz",
    path: ["endDate"],
  });

export const facilitySettingsSchema = z
  .object({
    name: z.string().min(2, "Tesis adı en az 2 karakter olmalı"),
    openingTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
    closingTime: z.string().regex(hhmmRegex, "Saat formatı HH:MM olmalı"),
    slotMinutes: z.coerce.number().int().refine((v) => [30, 60, 90, 120].includes(v), {
      message: "Slot süresi 30/60/90/120 olmalı",
    }),
  })
  .refine((data) => data.openingTime < data.closingTime, {
    message: "Açılış saati kapanıştan küçük olmalı",
    path: ["closingTime"],
  });

export const pitchSchema = z.object({
  name: z.string().min(2, "Saha adı en az 2 karakter olmalı"),
  defaultHourlyPrice: z.coerce
    .number()
    .int("Fiyat tam sayı olmalı")
    .min(0, "Fiyat negatif olamaz"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type UpdateReservationInput = z.infer<typeof updateReservationSchema>;
export type CancelReservationInput = z.infer<typeof cancelReservationSchema>;
export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type DeleteExpenseInput = z.infer<typeof deleteExpenseSchema>;
export type CreatePriceRuleInput = z.infer<typeof createPriceRuleSchema>;
export type DeletePriceRuleInput = z.infer<typeof deletePriceRuleSchema>;
export type ReportRangeInput = z.infer<typeof reportRangeSchema>;
export type FacilitySettingsInput = z.infer<typeof facilitySettingsSchema>;
export type PitchInput = z.infer<typeof pitchSchema>;
