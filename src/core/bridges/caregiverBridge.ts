import type { CareActionType, CaregiverActionLog } from "../../types/caregiver";

export interface CaregiverBridgeAdapter {
  getActiveRoomCode: () => string | null;
  getMyProfileId: () => string | null;
  hasProfile: () => boolean;
  recordAction: (
    actionType: CareActionType,
    description: string,
    statChanges?: CaregiverActionLog["statChanges"],
    itemUsedName?: string
  ) => void;
  triggerDebouncedPetSync: () => void;
}

const noopAdapter: CaregiverBridgeAdapter = {
  getActiveRoomCode: () => null,
  getMyProfileId: () => null,
  hasProfile: () => false,
  recordAction: () => {},
  triggerDebouncedPetSync: () => {},
};

let activeAdapter: CaregiverBridgeAdapter = noopAdapter;

/**
 * Registers the live caregiver store adapter without introducing circular
 * imports between domain/useCase/store modules and caregiverStore.
 */
export function registerCaregiverBridge(adapter: CaregiverBridgeAdapter): void {
  activeAdapter = adapter;
}

export function getCaregiverBridge(): CaregiverBridgeAdapter {
  return activeAdapter;
}
