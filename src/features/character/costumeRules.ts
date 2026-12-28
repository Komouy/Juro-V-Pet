/**
 * Returns true if the given modelVariant replaces Juro's default round side arms.
 */
export function costumeReplacesDefaultArms(modelVariant?: string): boolean {
  return (
    modelVariant === "cat-cream-cake" ||
    modelVariant === "swim-duck" ||
    modelVariant === "frog-hoodie"
  );
}

/**
 * Returns true if the given modelVariant supplies a 3D sculpted beak/mouth
 * that replaces Juro's flat 2D mouth shape.
 */
export function costumeHidesDefaultMouth(modelVariant?: string): boolean {
  return modelVariant === "swim-duck";
}
