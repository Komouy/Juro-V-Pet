import React, { Suspense, lazy } from "react";
import type { VisitorSpec } from "../../../data/visitorCatalog";
import type { FishSpecies } from "../../../engine/fishing/fishCatalog";
import type { FoodItem, ToyItem } from "../../../types/pet";
import { CaregiverOnboardingModal } from "../../caregiver/CaregiverOnboardingModal";
import type { ActionMenuStyle } from "../../../stores/uiStore";

const FishingModal = lazy(() =>
  import("../../fishing/FishingModal").then((m) => ({ default: m.FishingModal }))
);
const BackpackModal = lazy(() =>
  import("../../inventory/BackpackModal").then((m) => ({ default: m.BackpackModal }))
);
const SeedShopModal = lazy(() =>
  import("../../farm/SeedShopModal").then((m) => ({ default: m.SeedShopModal }))
);
const CampfireCookingModal = lazy(() =>
  import("../../cooking/CampfireCookingModal").then((m) => ({
    default: m.CampfireCookingModal,
  }))
);
const VisitorTradeModal = lazy(() =>
  import("../../visitors/VisitorTradeModal").then((m) => ({
    default: m.VisitorTradeModal,
  }))
);

export interface ViewportModalsProps {
  actionMenuStyle: ActionMenuStyle;
  hasRegisteredName: boolean;
  isSeedShopOpen: boolean;
  onCloseSeedShop: () => void;
  isCampfireOpen: boolean;
  onCloseCampfire: () => void;
  activeVisitor: VisitorSpec | null;
  visitorInitialTab?: "trade" | "potions" | "fish";
  onCloseVisitor: () => void;
  isFishingOpen: boolean;
  onCloseFishing: () => void;
  isBackpackOpen: boolean;
  onCloseBackpack: () => void;
  onFeedFood: (food: FoodItem) => void;
  onPlayToy: (toy: ToyItem) => void;
  onFeedFish: (fish: FishSpecies) => void;
}

/**
 * Lazy-loaded modal stack for PetViewport.
 */
export const ViewportModals: React.FC<ViewportModalsProps> = ({
  actionMenuStyle,
  hasRegisteredName,
  isSeedShopOpen,
  onCloseSeedShop,
  isCampfireOpen,
  onCloseCampfire,
  activeVisitor,
  visitorInitialTab,
  onCloseVisitor,
  isFishingOpen,
  onCloseFishing,
  isBackpackOpen,
  onCloseBackpack,
  onFeedFood,
  onPlayToy,
  onFeedFish,
}) => {
  return (
    <>
      {isSeedShopOpen && (
        <Suspense fallback={null}>
          <SeedShopModal isOpen={isSeedShopOpen} onClose={onCloseSeedShop} />
        </Suspense>
      )}

      {isCampfireOpen && (
        <Suspense fallback={null}>
          <CampfireCookingModal isOpen={isCampfireOpen} onClose={onCloseCampfire} />
        </Suspense>
      )}

      {activeVisitor && (
        <Suspense fallback={null}>
          <VisitorTradeModal
            visitor={activeVisitor}
            initialTab={visitorInitialTab}
            onClose={onCloseVisitor}
          />
        </Suspense>
      )}

      {isFishingOpen && (
        <Suspense fallback={null}>
          <FishingModal
            isOpen={isFishingOpen}
            onClose={onCloseFishing}
            isDockMode={actionMenuStyle === "dock"}
          />
        </Suspense>
      )}

      {isBackpackOpen && (
        <Suspense fallback={null}>
          <BackpackModal
            isOpen={isBackpackOpen}
            onClose={onCloseBackpack}
            onFeedFood={onFeedFood}
            onPlayToy={onPlayToy}
            onFeedFish={onFeedFish}
          />
        </Suspense>
      )}

      {!hasRegisteredName && <CaregiverOnboardingModal />}
    </>
  );
};
