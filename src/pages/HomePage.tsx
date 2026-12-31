import React, { useEffect } from "react";
import { PetViewport } from "../components/pet/PetViewport";
import { usePetStore } from "../stores/petStore";

export interface HomePageProps {
  isPaused?: boolean;
}

export const HomePage: React.FC<HomePageProps> = ({ isPaused = false }) => {
  const recalculateFromTimestamp = usePetStore((s) => s.recalculateFromTimestamp);

  useEffect(() => {
    // Hitung status pet saat halaman pertama kali dimuat (berdasarkan timestamp terakhir)
    recalculateFromTimestamp();
  }, [recalculateFromTimestamp]);

  return (
    <main className="relative z-10 flex-1 min-h-0 w-full flex flex-col pointer-events-none">
      <PetViewport isPaused={isPaused} />
    </main>
  );
};
