"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StateBlock } from "@/components/ui/state-block";
import { formatTry } from "@/lib/currency";
import { hasRuleOverlap, WEEKDAY_LABELS_TR } from "@/lib/pricing";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  createPriceRuleSchema,
  deletePriceRuleSchema,
  facilitySettingsSchema,
  pitchSchema,
} from "@/lib/validations";
import type { Pitch, PitchPriceRule } from "@/types/domain";

const slotOptions = [30, 60, 90, 120];

type EditablePitch = {
  id: string;
  name: string;
  defaultHourlyPrice: number;
  isSaving: boolean;
  message: string | null;
  error: string | null;
};

export default function SettingsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [facilityId, setFacilityId] = useState("");
  const [facilityForm, setFacilityForm] = useState({
    name: "",
    openingTime: "09:00",
    closingTime: "23:00",
    slotMinutes: "60",
  });
  const [facilitySaving, setFacilitySaving] = useState(false);
  const [facilityMessage, setFacilityMessage] = useState<string | null>(null);

  const [pitches, setPitches] = useState<EditablePitch[]>([]);
  const [newPitchName, setNewPitchName] = useState("");
  const [newPitchPrice, setNewPitchPrice] = useState("2000");
  const [newPitchSaving, setNewPitchSaving] = useState(false);
  const [newPitchMessage, setNewPitchMessage] = useState<string | null>(null);
  const [newPitchError, setNewPitchError] = useState<string | null>(null);

  const [priceRules, setPriceRules] = useState<PitchPriceRule[]>([]);
  const [ruleForm, setRuleForm] = useState({
    pitchId: "",
    dayOfWeek: "1",
    startTime: "18:00",
    endTime: "23:00",
    hourlyPrice: "2500",
  });
  const [ruleSaving, setRuleSaving] = useState(false);
  const [ruleMessage, setRuleMessage] = useState<string | null>(null);
  const [ruleError, setRuleError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      setIsLoading(true);
      setError(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setFacilityId(user.id);

      const [facilityResult, pitchesResult, rulesResult] = await Promise.all([
        supabase.from("facilities").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("pitches")
          .select("*")
          .eq("facility_id", user.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("pitch_price_rules")
          .select("*")
          .eq("facility_id", user.id)
          .order("day_of_week", { ascending: true })
          .order("start_time", { ascending: true }),
      ]);

      if (facilityResult.error || pitchesResult.error || rulesResult.error) {
        setError(
          facilityResult.error?.message ??
            pitchesResult.error?.message ??
            rulesResult.error?.message ??
            "Ayarlar yüklenemedi.",
        );
        setIsLoading(false);
        return;
      }

      if (!facilityResult.data) {
        setError("Tesis kaydı bulunamadı. Lütfen seed çalıştırın veya yeniden kayıt olun.");
        setIsLoading(false);
        return;
      }

      const facility = facilityResult.data as {
        name: string;
        opening_time: string;
        closing_time: string;
        slot_minutes: number;
      };

      const pitchRows = (pitchesResult.data ?? []) as Pitch[];
      const loadedRules = (rulesResult.data ?? []) as PitchPriceRule[];

      setFacilityForm({
        name: facility.name,
        openingTime: facility.opening_time,
        closingTime: facility.closing_time,
        slotMinutes: String(facility.slot_minutes),
      });

      setPitches(
        pitchRows.map((pitch) => ({
          id: pitch.id,
          name: pitch.name,
          defaultHourlyPrice: pitch.default_hourly_price,
          isSaving: false,
          message: null,
          error: null,
        })),
      );

      setPriceRules(loadedRules);
      setRuleForm((prev) => ({
        ...prev,
        pitchId: prev.pitchId || pitchRows[0]?.id || "",
      }));

      setIsLoading(false);
    }

    void loadSettings();
  }, [router, supabase]);

  function updatePitchField(id: string, field: "name" | "defaultHourlyPrice", value: string) {
    setPitches((prev) =>
      prev.map((pitch) => {
        if (pitch.id !== id) return pitch;

        if (field === "defaultHourlyPrice") {
          return {
            ...pitch,
            defaultHourlyPrice: Number(value || 0),
            message: null,
            error: null,
          };
        }

        return {
          ...pitch,
          name: value,
          message: null,
          error: null,
        };
      }),
    );
  }

  async function saveFacilitySettings() {
    if (!facilityId) return;

    setFacilityMessage(null);

    const parsed = facilitySettingsSchema.safeParse({
      name: facilityForm.name,
      openingTime: facilityForm.openingTime,
      closingTime: facilityForm.closingTime,
      slotMinutes: Number(facilityForm.slotMinutes),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Tesis ayarları geçersiz.");
      return;
    }

    setFacilitySaving(true);
    setError(null);

    const facilitiesTable = supabase.from("facilities") as unknown as {
      update: (values: {
        name: string;
        opening_time: string;
        closing_time: string;
        slot_minutes: number;
      }) => {
        eq: (
          column: string,
          value: string,
        ) => Promise<{ error: { message: string } | null }>;
      };
    };

    const { error: updateError } = await facilitiesTable
      .update({
        name: parsed.data.name,
        opening_time: parsed.data.openingTime,
        closing_time: parsed.data.closingTime,
        slot_minutes: parsed.data.slotMinutes,
      })
      .eq("id", facilityId);

    setFacilitySaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setFacilityMessage("Tesis ayarları güncellendi.");
  }

  async function savePitch(pitchId: string) {
    const pitch = pitches.find((item) => item.id === pitchId);
    if (!pitch) return;

    const parsed = pitchSchema.safeParse({
      name: pitch.name,
      defaultHourlyPrice: pitch.defaultHourlyPrice,
    });

    if (!parsed.success) {
      setPitches((prev) =>
        prev.map((item) =>
          item.id === pitchId
            ? {
                ...item,
                error: parsed.error.issues[0]?.message ?? "Geçersiz saha bilgisi.",
                message: null,
              }
            : item,
        ),
      );
      return;
    }

    setPitches((prev) =>
      prev.map((item) =>
        item.id === pitchId ? { ...item, isSaving: true, error: null, message: null } : item,
      ),
    );

    const pitchesUpdateTable = supabase.from("pitches") as unknown as {
      update: (values: {
        name: string;
        default_hourly_price: number;
      }) => {
        eq: (
          column: string,
          value: string,
        ) => Promise<{ error: { message: string } | null }>;
      };
    };

    const { error: updateError } = await pitchesUpdateTable
      .update({
        name: parsed.data.name,
        default_hourly_price: parsed.data.defaultHourlyPrice,
      })
      .eq("id", pitchId);

    setPitches((prev) =>
      prev.map((item) =>
        item.id === pitchId
          ? {
              ...item,
              isSaving: false,
              error: updateError?.message ?? null,
              message: updateError ? null : "Saha kaydedildi.",
            }
          : item,
      ),
    );
  }

  async function createPitch() {
    if (!facilityId) return;

    setNewPitchError(null);
    setNewPitchMessage(null);

    const parsed = pitchSchema.safeParse({
      name: newPitchName,
      defaultHourlyPrice: Number(newPitchPrice),
    });

    if (!parsed.success) {
      setNewPitchError(parsed.error.issues[0]?.message ?? "Geçersiz saha bilgisi.");
      return;
    }

    setNewPitchSaving(true);

    const pitchesInsertTable = supabase.from("pitches") as unknown as {
      insert: (values: {
        facility_id: string;
        name: string;
        default_hourly_price: number;
      }) => {
        select: (columns: string) => {
          single: () => Promise<{ data: unknown; error: { message: string } | null }>;
        };
      };
    };

    const { data, error: insertError } = await pitchesInsertTable
      .insert({
        facility_id: facilityId,
        name: parsed.data.name,
        default_hourly_price: parsed.data.defaultHourlyPrice,
      })
      .select("*")
      .single();

    setNewPitchSaving(false);

    if (insertError) {
      setNewPitchError(insertError.message);
      return;
    }

    const created = data as Pitch;

    setPitches((prev) => [
      ...prev,
      {
        id: created.id,
        name: created.name,
        defaultHourlyPrice: created.default_hourly_price,
        isSaving: false,
        message: null,
        error: null,
      },
    ]);

    setRuleForm((prev) => ({
      ...prev,
      pitchId: prev.pitchId || created.id,
    }));

    setNewPitchName("");
    setNewPitchPrice("2000");
    setNewPitchMessage("Yeni saha eklendi.");
  }

  async function createPriceRule() {
    if (!facilityId) return;

    setRuleError(null);
    setRuleMessage(null);

    const parsed = createPriceRuleSchema.safeParse({
      pitchId: ruleForm.pitchId,
      dayOfWeek: Number(ruleForm.dayOfWeek),
      startTime: ruleForm.startTime,
      endTime: ruleForm.endTime,
      hourlyPrice: Number(ruleForm.hourlyPrice),
    });

    if (!parsed.success) {
      setRuleError(parsed.error.issues[0]?.message ?? "Geçersiz fiyat kuralı.");
      return;
    }

    if (
      hasRuleOverlap({
        existingRules: priceRules,
        pitchId: parsed.data.pitchId,
        dayOfWeek: parsed.data.dayOfWeek,
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
      })
    ) {
      setRuleError("Aynı saha/gün için çakışan bir saat aralığı var.");
      return;
    }

    setRuleSaving(true);

    const rulesInsertTable = supabase.from("pitch_price_rules") as unknown as {
      insert: (values: {
        facility_id: string;
        pitch_id: string;
        day_of_week: number;
        start_time: string;
        end_time: string;
        hourly_price: number;
      }) => {
        select: (columns: string) => {
          single: () => Promise<{ data: unknown; error: { message: string } | null }>;
        };
      };
    };

    const { data, error: insertError } = await rulesInsertTable
      .insert({
        facility_id: facilityId,
        pitch_id: parsed.data.pitchId,
        day_of_week: parsed.data.dayOfWeek,
        start_time: parsed.data.startTime,
        end_time: parsed.data.endTime,
        hourly_price: parsed.data.hourlyPrice,
      })
      .select("*")
      .single();

    setRuleSaving(false);

    if (insertError) {
      setRuleError(insertError.message);
      return;
    }

    const createdRule = data as PitchPriceRule;
    setPriceRules((prev) =>
      [...prev, createdRule].sort((a, b) => {
        if (a.pitch_id !== b.pitch_id) return a.pitch_id > b.pitch_id ? 1 : -1;
        if (a.day_of_week !== b.day_of_week) return a.day_of_week - b.day_of_week;
        if (a.start_time !== b.start_time) return a.start_time > b.start_time ? 1 : -1;
        return a.end_time > b.end_time ? 1 : -1;
      }),
    );

    setRuleMessage("Saat bazlı fiyat kuralı eklendi.");
  }

  async function deletePriceRule(ruleId: string) {
    const parsed = deletePriceRuleSchema.safeParse({ ruleId });
    if (!parsed.success) {
      setRuleError(parsed.error.issues[0]?.message ?? "Geçersiz fiyat kuralı.");
      return;
    }

    const rulesDeleteTable = supabase.from("pitch_price_rules") as unknown as {
      delete: () => {
        eq: (
          column: string,
          value: string,
        ) => Promise<{ error: { message: string } | null }>;
      };
    };

    const { error: deleteError } = await rulesDeleteTable
      .delete()
      .eq("id", parsed.data.ruleId);

    if (deleteError) {
      setRuleError(deleteError.message);
      return;
    }

    setPriceRules((prev) => prev.filter((rule) => rule.id !== ruleId));
  }

  function getPitchName(pitchId: string) {
    return pitches.find((pitch) => pitch.id === pitchId)?.name ?? "Bilinmeyen Saha";
  }

  return (
    <PageShell title="Ayarlar" subtitle="Tesis bilgileri, saha ve fiyat yönetimi">
      <div className="space-y-3">
        {error ? <StateBlock variant="error" message={error} /> : null}
        {isLoading ? <StateBlock variant="loading" message="Ayarlar yükleniyor..." /> : null}

        <section className="rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#16392C]">Tesis Ayarları</h2>
            {facilityMessage ? (
              <span className="text-xs font-medium text-[#1E5A34]">{facilityMessage}</span>
            ) : null}
          </div>

          <div className="space-y-3">
            <div>
              <Label htmlFor="facilityName">Tesis Adı</Label>
              <Input
                id="facilityName"
                value={facilityForm.name}
                onChange={(event) =>
                  setFacilityForm((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="Tesis adı"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="opening">Açılış</Label>
                <Input
                  id="opening"
                  type="time"
                  value={facilityForm.openingTime}
                  onChange={(event) =>
                    setFacilityForm((prev) => ({ ...prev, openingTime: event.target.value }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="closing">Kapanış</Label>
                <Input
                  id="closing"
                  type="time"
                  value={facilityForm.closingTime}
                  onChange={(event) =>
                    setFacilityForm((prev) => ({ ...prev, closingTime: event.target.value }))
                  }
                />
              </div>
            </div>

            <div>
              <Label>Slot Süresi</Label>
              <Select
                value={facilityForm.slotMinutes}
                onValueChange={(value) =>
                  setFacilityForm((prev) => ({ ...prev, slotMinutes: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Slot süresi" />
                </SelectTrigger>
                <SelectContent>
                  {slotOptions.map((minute) => (
                    <SelectItem key={minute} value={String(minute)}>
                      {minute} dk
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button onClick={saveFacilitySettings} disabled={facilitySaving} className="min-h-12 sm:w-auto">
              {facilitySaving ? "Kaydediliyor..." : "Tesis Ayarlarını Kaydet"}
            </Button>
          </div>
        </section>

        <section className="rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-[#16392C]">Saha Fiyatları</h2>
          <p className="mt-1 text-xs text-[#5A7568]">
            Saha adı ve saatlik fiyatı güncelleyin. Dashboard fiyat hesabı otomatik güncellenir.
          </p>

          <div className="mt-3 space-y-3">
            {pitches.map((pitch) => (
              <article key={pitch.id} className="rounded-xl border border-[#E6EEE5] bg-[#FAFCF9] p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_180px_auto] sm:items-end">
                  <div>
                    <Label htmlFor={`pitch-name-${pitch.id}`}>Saha Adı</Label>
                    <Input
                      id={`pitch-name-${pitch.id}`}
                      value={pitch.name}
                      onChange={(event) => updatePitchField(pitch.id, "name", event.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`pitch-price-${pitch.id}`}>Saatlik Fiyat (TRY)</Label>
                    <Input
                      id={`pitch-price-${pitch.id}`}
                      type="number"
                      min={0}
                      value={pitch.defaultHourlyPrice}
                      onChange={(event) =>
                        updatePitchField(pitch.id, "defaultHourlyPrice", event.target.value)
                      }
                    />
                  </div>
                  <Button
                    onClick={() => void savePitch(pitch.id)}
                    disabled={pitch.isSaving}
                    className="min-h-11 sm:w-auto"
                  >
                    {pitch.isSaving ? "Kaydediliyor..." : "Kaydet"}
                  </Button>
                </div>

                {pitch.message ? (
                  <p className="mt-2 text-xs font-medium text-[#1E5A34]">{pitch.message}</p>
                ) : null}
                {pitch.error ? (
                  <p className="mt-2 text-xs font-medium text-[#B3261E]">{pitch.error}</p>
                ) : null}
              </article>
            ))}

            {pitches.length === 0 && !isLoading ? (
              <StateBlock variant="empty" message="Henüz saha bulunmuyor." />
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-[#16392C]">Yeni Saha Ekle</h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_180px_auto] sm:items-end">
            <div>
              <Label htmlFor="newPitchName">Saha Adı</Label>
              <Input
                id="newPitchName"
                value={newPitchName}
                onChange={(event) => setNewPitchName(event.target.value)}
                placeholder="Saha adı"
              />
            </div>
            <div>
              <Label htmlFor="newPitchPrice">Saatlik Fiyat (TRY)</Label>
              <Input
                id="newPitchPrice"
                type="number"
                min={0}
                value={newPitchPrice}
                onChange={(event) => setNewPitchPrice(event.target.value)}
              />
            </div>
            <Button onClick={createPitch} disabled={newPitchSaving} className="min-h-11 sm:w-auto">
              {newPitchSaving ? "Ekleniyor..." : "Saha Ekle"}
            </Button>
          </div>

          {newPitchMessage ? (
            <p className="mt-2 text-xs font-medium text-[#1E5A34]">{newPitchMessage}</p>
          ) : null}
          {newPitchError ? (
            <p className="mt-2 text-xs font-medium text-[#B3261E]">{newPitchError}</p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-[#16392C]">Saat Bazlı Fiyat Tarifesi</h2>
          <p className="mt-1 text-xs text-[#5A7568]">
            Prime-time veya hafta sonu için farklı fiyat belirleyin. Çakışan aralıklar engellenir.
          </p>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <Label>Saha</Label>
              <Select
                value={ruleForm.pitchId}
                onValueChange={(value) => setRuleForm((prev) => ({ ...prev, pitchId: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Saha seçin" />
                </SelectTrigger>
                <SelectContent>
                  {pitches.map((pitch) => (
                    <SelectItem key={pitch.id} value={pitch.id}>
                      {pitch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Gün</Label>
              <Select
                value={ruleForm.dayOfWeek}
                onValueChange={(value) => setRuleForm((prev) => ({ ...prev, dayOfWeek: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Gün seçin" />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAY_LABELS_TR.map((label, index) => (
                    <SelectItem key={label} value={String(index)}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_180px_auto] sm:items-end">
            <div>
              <Label htmlFor="ruleStart">Başlangıç</Label>
              <Input
                id="ruleStart"
                type="time"
                value={ruleForm.startTime}
                onChange={(event) =>
                  setRuleForm((prev) => ({ ...prev, startTime: event.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="ruleEnd">Bitiş</Label>
              <Input
                id="ruleEnd"
                type="time"
                value={ruleForm.endTime}
                onChange={(event) => setRuleForm((prev) => ({ ...prev, endTime: event.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="rulePrice">Saatlik Fiyat (TRY)</Label>
              <Input
                id="rulePrice"
                type="number"
                min={0}
                value={ruleForm.hourlyPrice}
                onChange={(event) =>
                  setRuleForm((prev) => ({ ...prev, hourlyPrice: event.target.value }))
                }
              />
            </div>
            <Button onClick={createPriceRule} disabled={ruleSaving} className="min-h-11 sm:w-auto">
              {ruleSaving ? "Ekleniyor..." : "Kural Ekle"}
            </Button>
          </div>

          {ruleMessage ? <p className="mt-2 text-xs font-medium text-[#1E5A34]">{ruleMessage}</p> : null}
          {ruleError ? <p className="mt-2 text-xs font-medium text-[#B3261E]">{ruleError}</p> : null}

          <div className="mt-3 space-y-2">
            {priceRules.map((rule) => (
              <article
                key={rule.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E6EEE5] bg-[#FAFCF9] px-3 py-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[#16392C]">
                    {getPitchName(rule.pitch_id)} | {WEEKDAY_LABELS_TR[rule.day_of_week]}
                  </p>
                  <p className="text-xs text-[#5A7568]">
                    {rule.start_time} - {rule.end_time} | {formatTry(rule.hourly_price)} / saat
                  </p>
                </div>

                <button
                  type="button"
                  className="text-xs font-medium text-[#315244] underline"
                  onClick={() => void deletePriceRule(rule.id)}
                >
                  Sil
                </button>
              </article>
            ))}

            {priceRules.length === 0 && !isLoading ? (
              <StateBlock variant="empty" message="Henüz saat bazlı fiyat kuralı yok." />
            ) : null}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
