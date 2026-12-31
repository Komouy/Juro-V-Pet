import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { addPetMemory } from "../../services/petMemoryService";
import {
  claimUniqueDisplayName,
  getCloudAccountSnapshot,
} from "../../services/supabase/cloudSaveService";
import { soundEffects } from "../../engine/audio/soundEffects";
import { PixelInput } from "../ui/PixelInput";
import { Button } from "../ui/Button";
import { RpgUserIcon } from "../ui/JuroRpgIcons";

interface CaregiverOnboardingModalProps {
  onSuccess?: (name: string) => void;
}

export const CaregiverOnboardingModal: React.FC<CaregiverOnboardingModalProps> = ({ onSuccess }) => {
  const [nameInput, setNameInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const setProfile = useCaregiverStore((s) => s.setProfile);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();

    if (cleanName.length < 2) {
      setErrorMsg("Nama minimal 2 karakter.");
      soundEffects.playDizzy();
      return;
    }

    if (cleanName.length > 20) {
      setErrorMsg("Nama maksimal 20 karakter.");
      soundEffects.playDizzy();
      return;
    }

    setErrorMsg(null);
    setProfile(cleanName);

    // Rekam ke memori batin Juro bahwa perawatnya bernama {cleanName}
    addPetMemory(`Perawat Juro bernama ${cleanName}.`, "profile");

    // Jika Supabase aktif, upayakan klaim nama unik secara non-blocking agar akun cloud selaras
    if (getCloudAccountSnapshot().configured && cleanName.length >= 3) {
      void claimUniqueDisplayName(cleanName);
    }

    soundEffects.playSuccess();
    onSuccess?.(cleanName);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lembah Juro"
      data-back-dismissable="true"
      className="fixed inset-0 z-100 flex items-center justify-center p-2.5 sm:p-4 bg-[#1A1008]/60 select-none animate-fade-in"
    >
      <div className="ui-wood-shell relative w-full max-w-sm max-h-[calc(100dvh-1.25rem)] overflow-y-auto overflow-x-hidden rounded-[12px] animate-scale-up">
        <div className="ui-wood-header px-5 py-2.5 land-short:py-2 flex items-center justify-center gap-2">
          <h2 className="font-sans text-sm sm:text-base font-bold uppercase tracking-wide text-[#FFFBEB]">
            Lembah Juro
          </h2>
        </div>

        <div className="ui-parchment-well m-1.5 rounded-[8px] p-4 sm:p-5 land-short:p-3">
          <div className="text-center mb-3 land-short:mb-2">
            <div className="inline-flex items-center justify-center w-11 h-11 land-short:w-9 land-short:h-9 bg-[#FFF9ED] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#3A3530] rounded-[8px] shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409]">
              <RpgUserIcon size={24} />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3 land-short:gap-2">
          <PixelInput
            id="caregiver-name"
            label="Namamu"
            type="text"
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            onClear={() => setNameInput("")}
            placeholder="Tulis namamu di sini..."
            autoFocus
            maxLength={20}
            error={errorMsg ?? undefined}
          />

          <Button
            type="submit"
            label="Mulai Merawat Juro"
            variant="accent"
            size="md"
            className="w-full"
          />
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
};
