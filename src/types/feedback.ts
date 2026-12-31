export type FloatingFeedbackType =
  | "hunger"
  | "energy"
  | "happy"
  | "clean"
  | "xp"
  | "coins"
  | "affection"
  | "crystal"
  | "custom";

export interface FloatingFeedbackItem {
  id: string;
  text: string;
  type: FloatingFeedbackType;
  colorClass: string;
  iconType?: "food" | "happy" | "clean" | "energy" | "xp" | "coin" | "heart" | "crystal" | "bubble";
  x?: number;
  y?: number;
  createdAt: number;
}
