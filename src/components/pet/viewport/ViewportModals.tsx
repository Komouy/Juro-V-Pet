import React, { Suspense, lazy } from "react";
import type { VisitorSpec } from "../../../data/visitorCatalog";
import type { FishSpecies } from "../../../engine/fishing/fishCatalog";
import type { FoodItem, ToyItem } from "../../../types/pet";
import { CaregiverOnboardingModal } from "../../caregiver/CaregiverOnboardingModal";
import { SoloDockChatBar } from "./SoloDockChatBar";
import type { ActionMenuStyle } from "../../../stores/uiStore";

const JuroChatModal = lazy(() =>
  import("./JuroChatModal").then((m) => ({ default: m.JuroChatModal }))
);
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
  petName: string;
  actionMenuStyle: ActionMenuStyle;
  isPaired: boolean;
  hasRegisteredName: boolean;
  isChatOpen: boolean;
  onCloseChat: () => void;
  pendingChatMessage: string | null;
  onConsumePendingChatMessage: () => void;
  onLocalPetReply: (reply: string) => void;
  isSpeechLoading: boolean;
  onSendSoloMessage: (msg: string) => void;
  isSeedShopOpen: boolean;
  onCloseSeedShop: () => void;
  isCampfireOpen: boolean;
  onCloseCampfire: () => void;
  activeVisitor: VisitorSpec | null;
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
 * Lazy-loaded modal & chat stack for PetViewport.
 */
export const ViewportModals: React.FC<ViewportModalsProps> = ({
  petName,
  actionMenuStyle,
  isPaired,
  hasRegisteredName,
  isChatOpen,
  onCloseChat,
  pendingChatMessage,
  onConsumePendingChatMessage,
  onLocalPetReply,
  isSpeechLoading,
  onSendSoloMessage,
  isSeedShopOpen,
  onCloseSeedShop,
  isCampfireOpen,
  onCloseCampfire,
  activeVisitor,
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
      {isChatOpen && isPaired && (
        <Suspense fallback={null}>
          <JuroChatModal
            isOpen={isChatOpen}
            onClose={onCloseChat}
            isDockMode={actionMenuStyle === "dock"}
            pendingMessage={pendingChatMessage}
            onConsumePendingMessage={onConsumePendingChatMessage}
            onLocalPetReply={onLocalPetReply}
          />
        </Suspense>
      )}
      {isChatOpen && !isPaired && (
        <SoloDockChatBar
          petName={petName}
          isLoading={isSpeechLoading}
          onClose={onCloseChat}
          onSend={onSendSoloMessage}
        />
      )}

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
          <VisitorTradeModal visitor={activeVisitor} onClose={onCloseVisitor} />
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
