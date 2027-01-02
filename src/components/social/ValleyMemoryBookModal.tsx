import React, { useMemo, useState } from "react";
import { usePetStore } from "../../stores/petStore";
import { useGameStore } from "../../stores/gameStore";
import { useFarmStore } from "../../stores/farmStore";
import { useJournalStore } from "../../stores/journalStore";
import { usePersonalityStore } from "../../stores/personalityStore";
import { useForagingStore } from "../../stores/foragingStore";
import { SEED_CATALOG } from "../../data/farmCatalog";
import { CRYSTAL_CATALOG } from "../../data/economyCatalog";
import { FISH_CATALOG } from "../../engine/fishing/fishCatalog";
import { RpgCloseIcon } from "../ui/JuroRpgIcons";
import { CropIllustration } from "../farm/CropIllustration";
import { FishIllustration } from "../fishing/FishIllustration";
import { ItemIllustration } from "../items/ItemIllustration";
import { soundEffects } from "../../engine/audio/soundEffects";

type MemoryBookTab = "memories" | "collection";

export interface ValleyMemoryBookModalProps {
  onClose: () => void;
}

interface CollectionTileProps {
  label: string;
  qty: number;
  icon: React.ReactNode;
}

const CollectionTile: React.FC<CollectionTileProps> = ({ label, qty, icon }) => {
  const discovered = qty > 0;
  return (
    <div
      title={label}
      aria-label={label}
      className={`relative rounded-[10px] border p-2 flex flex-col items-center justify-center gap-1 ${
        discovered
          ? "bg-[#FFFDF8] dark:bg-[#241E1A] border-[#3B2314]/45"
          : "bg-[#EFE4CE]/45 dark:bg-[#1E1A17] border-[#3B2314]/20"
      }`}
    >
      <div className={discovered ? "" : "grayscale opacity-40"}>{icon}</div>
      <span className="text-[10px] font-black leading-none text-[#5C3A21] dark:text-[#D6C7B2]">
        {discovered ? `×${qty}` : "-"}
      </span>
    </div>
  );
};

function formatRelativeMoment(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} hari lalu`;
}

export const ValleyMemoryBookModal: React.FC<ValleyMemoryBookModalProps> = ({
  onClose,
}) => {
  const [tab, setTab] = useState<MemoryBookTab>("memories");

  const petName = usePetStore((s) => s.name);
  const petLevel = usePetStore((s) => s.level);
  const careStreakCount = useJournalStore((s) => s.careStreakCount);
  const episodicMemory = usePersonalityStore((s) => s.episodicMemory);
  const totalForaged = useForagingStore((s) => s.totalCollectedCount);
  const caughtFish = useGameStore((s) => s.caughtFish);
  const crystals = useGameStore((s) => s.crystals);
  const cropInventory = useFarmStore((s) => s.cropInventory);

  const cropTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const entry of Object.values(cropInventory)) {
      if (!entry || entry.count <= 0) continue;
      totals[entry.seedId] = (totals[entry.seedId] ?? 0) + entry.count;
    }
    return totals;
  }, [cropInventory]);

  return (
    <div
      data-testid="valley-memory-book-modal"
      className="pointer-events-auto touch-auto fixed inset-0 z-[115] flex items-center justify-center p-2.5 sm:p-4 bg-[#241409]/55"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          soundEffects.playDismiss();
          onClose();
        }
      }}
    >
      <div
        className="pointer-events-auto w-full max-w-[580px] max-h-[calc(100dvh-1.25rem)] overflow-y-auto overflow-x-hidden rounded-[14px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/75 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_4px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] dark:text-[#FAF3E3]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3 land-short:py-2 bg-[#EFE4CE] dark:bg-[#29231E] border-b border-[#3B2314]/35">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg viewBox="0 0 24 24" width={20} height={20} fill="none" aria-hidden="true">
              <path
                d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16.5H7A2.5 2.5 0 0 0 4.5 22V5.5Z"
                fill="#E89E54"
                stroke="#3B2314"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M4.5 19.5A2.5 2.5 0 0 1 7 17h11.5"
                stroke="#3B2314"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <line x1="9" y1="7.5" x2="15" y2="7.5" stroke="#FAF3E3" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="9" y1="11" x2="13.5" y2="11" stroke="#FAF3E3" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <h2 className="text-[14px] sm:text-[15px] font-black tracking-tight truncate">
              Buku Kenangan Lembah
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-[9px] bg-[#FAF3E3] dark:bg-[#1C1917] p-0.5 border border-[#3B2314]/45">
              <button
                type="button"
                data-testid="memory-book-tab-memories"
                onClick={() => {
                  soundEffects.playTab();
                  setTab("memories");
                }}
                className={`px-2.5 py-1 rounded-[7px] text-[11px] font-bold transition-colors cursor-pointer ${
                  tab === "memories"
                    ? "bg-[#E86A17] text-white"
                    : "text-[#5C3A21] dark:text-[#D6C7B2] hover:bg-[#EFE4CE]/70"
                }`}
              >
                Kenangan
              </button>
              <button
                type="button"
                data-testid="memory-book-tab-collection"
                onClick={() => {
                  soundEffects.playTab();
                  setTab("collection");
                }}
                className={`px-2.5 py-1 rounded-[7px] text-[11px] font-bold transition-colors cursor-pointer ${
                  tab === "collection"
                    ? "bg-[#E86A17] text-white"
                    : "text-[#5C3A21] dark:text-[#D6C7B2] hover:bg-[#EFE4CE]/70"
                }`}
              >
                Koleksi
              </button>
            </div>

            <button
              type="button"
              data-testid="memory-book-close-btn"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              aria-label="Tutup Buku Kenangan"
              className="w-8 h-8 flex items-center justify-center rounded-[8px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/60 hover:border-[#E86A17] cursor-pointer"
            >
              <RpgCloseIcon size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 land-short:p-3 space-y-4 land-short:space-y-3">
          {tab === "memories" ? (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-[10px] bg-[#FFFDF8] dark:bg-[#241E1A] border border-[#3B2314]/35 px-3 py-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A5438] dark:text-[#B8A48E]">
                    Sahabat
                  </div>
                  <div className="mt-0.5 text-[13px] font-black truncate">
                    {petName} · Lv. {petLevel}
                  </div>
                </div>

                <div className="rounded-[10px] bg-[#FFFDF8] dark:bg-[#241E1A] border border-[#3B2314]/35 px-3 py-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A5438] dark:text-[#B8A48E]">
                    Hari Merawat
                  </div>
                  <div className="mt-0.5 text-[13px] font-black">
                    {Math.max(1, careStreakCount)} Hari
                  </div>
                </div>

                <div className="rounded-[10px] bg-[#FFFDF8] dark:bg-[#241E1A] border border-[#3B2314]/35 px-3 py-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A5438] dark:text-[#B8A48E]">
                    Temuan Lembah
                  </div>
                  <div className="mt-0.5 text-[13px] font-black">
                    {totalForaged} Kali
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-[#7A5438] dark:text-[#B8A48E]">
                  Catatan Momen Terbaru
                </h3>
                {episodicMemory.length === 0 ? (
                  <div className="rounded-[10px] bg-[#FFFDF8] dark:bg-[#241E1A] border border-[#3B2314]/30 px-3.5 py-4 text-[12px] text-[#6B4A31] dark:text-[#C4B29D]">
                    Belum ada catatan kenangan. Ajak Juro berjalan, memungut temuan lembah, atau merawat kebun untuk mulai mengisi halaman ini.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {episodicMemory.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-start justify-between gap-3 rounded-[10px] bg-[#FFFDF8] dark:bg-[#241E1A] border border-[#3B2314]/30 px-3.5 py-2.5"
                      >
                        <span className="text-[12px] font-semibold leading-snug">
                          {entry.summary}
                        </span>
                        <span className="shrink-0 text-[10px] font-bold text-[#8A6345] dark:text-[#A89682]">
                          {formatRelativeMoment(entry.timestamp)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <section className="space-y-2">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-[#7A5438] dark:text-[#B8A48E]">
                  Hasil Kebun
                </h3>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {SEED_CATALOG.map((seed) => (
                    <CollectionTile
                      key={seed.id}
                      label={seed.cropName}
                      qty={cropTotals[seed.id] ?? 0}
                      icon={<CropIllustration seedId={seed.id} variant="crop" size={28} />}
                    />
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-[#7A5438] dark:text-[#B8A48E]">
                  Ikan Sungai
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {FISH_CATALOG.map((fish) => {
                    const qty = caughtFish[fish.id]?.count ?? 0;
                    return (
                      <CollectionTile
                        key={fish.id}
                        label={fish.name}
                        qty={qty}
                        icon={
                          <FishIllustration
                            fishId={fish.id}
                            size={28}
                            mysteryHidden={qty <= 0}
                          />
                        }
                      />
                    );
                  })}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-[#7A5438] dark:text-[#B8A48E]">
                  Kristal Tambang
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {CRYSTAL_CATALOG.map((crystal) => (
                    <CollectionTile
                      key={crystal.id}
                      label={crystal.name}
                      qty={crystals[crystal.id] ?? 0}
                      icon={<ItemIllustration id={crystal.illustrationId} size={28} />}
                    />
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
