import React from "react";
import type * as THREE from "three";
import type { PangsitCookMethod } from "../../data/recipeCatalog";

/**
 * Distinct, recognizable cozy low-poly 3D model for each pangsit ingredient.
 * Replaces generic spheres with domain-authentic shapes (diced chicken, egg basket,
 * tapioca jar with scoop, spice bottles, garlic bulb, scallion bundle, carrot, fish, etc.).
 */
export const IngredientModel3D: React.FC<{
  ingredientKey: string;
  scale?: number;
}> = React.memo(({ ingredientKey, scale = 1 }) => {
  switch (ingredientKey) {
    case "pantry:chicken":
      // Ceramic plate with clustered diced chicken chunks & herb flecks
      return (
        <group scale={scale}>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.16, 0.12, 0.045, 14]} />
            <meshStandardMaterial color="#FAF3E3" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.135, 12]} />
            <meshStandardMaterial color="#EFE4CE" roughness={0.65} />
          </mesh>
          {[
            [-0.05, 0.075, 0.03, 0.2],
            [0.04, 0.08, 0.04, -0.3],
            [0.0, 0.095, -0.02, 0.5],
            [-0.04, 0.075, -0.05, -0.4],
            [0.055, 0.072, -0.03, 0.3],
            [0.01, 0.115, 0.01, 0.1],
          ].map(([x, y, z, r], idx) => (
            <mesh key={idx} position={[x, y, z]} rotation={[r, r * 1.4, 0]}>
              <boxGeometry args={[0.068, 0.052, 0.062]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#F2A07B" : "#E88D67"}
                roughness={0.62}
              />
            </mesh>
          ))}
          {/* Tiny chopped green garnish specks */}
          <mesh position={[-0.02, 0.145, 0.02]}>
            <boxGeometry args={[0.022, 0.01, 0.022]} />
            <meshStandardMaterial color="#22C55E" roughness={0.7} />
          </mesh>
          <mesh position={[0.03, 0.138, -0.01]}>
            <boxGeometry args={[0.02, 0.01, 0.02]} />
            <meshStandardMaterial color="#16A34A" roughness={0.7} />
          </mesh>
        </group>
      );

    case "pantry:egg":
      // Woven wooden tray holding 3 crisp oval cream eggs
      return (
        <group scale={scale}>
          <mesh position={[0, 0.035, 0]}>
            <cylinderGeometry args={[0.165, 0.135, 0.07, 12]} />
            <meshStandardMaterial color="#A66B3B" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.14, 12]} />
            <meshStandardMaterial color="#7C4A22" roughness={0.9} />
          </mesh>
          {[
            [-0.055, 0.105, 0.035, 0.18],
            [0.055, 0.105, 0.035, -0.18],
            [0.0, 0.11, -0.052, 0.12],
          ].map(([x, y, z, tilt], idx) => (
            <mesh
              key={idx}
              position={[x, y, z]}
              rotation={[tilt, 0, tilt * 0.6]}
              scale={[0.82, 1.18, 0.82]}
            >
              <sphereGeometry args={[0.062, 10, 8]} />
              <meshStandardMaterial
                color={idx === 2 ? "#FDE6C4" : "#FFF3DF"}
                roughness={0.42}
              />
            </mesh>
          ))}
        </group>
      );

    case "pantry:tapioca":
      // Open kraft-paper / stoneware flour jar with snowy tapioca mound & wooden scoop
      return (
        <group scale={scale}>
          <mesh position={[0, 0.085, 0]}>
            <cylinderGeometry args={[0.135, 0.125, 0.17, 12]} />
            <meshStandardMaterial color="#D4A373" roughness={0.85} />
          </mesh>
          {/* Band label around jar */}
          <mesh position={[0, 0.085, 0]}>
            <cylinderGeometry args={[0.138, 0.133, 0.065, 12]} />
            <meshStandardMaterial color="#FAF3E3" roughness={0.7} />
          </mesh>
          {/* Fine white tapioca flour mound */}
          <mesh position={[0, 0.17, 0]} scale={[1.0, 0.55, 1.0]}>
            <sphereGeometry args={[0.115, 10, 8]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.92} />
          </mesh>
          {/* Small wooden flour scoop resting in the jar */}
          <mesh position={[0.065, 0.22, 0.02]} rotation={[0.15, 0, -0.45]}>
            <cylinderGeometry args={[0.015, 0.018, 0.16, 6]} />
            <meshStandardMaterial color="#9A5B2F" roughness={0.8} />
          </mesh>
        </group>
      );

    case "pantry:seasoning":
      // Bamboo coaster with soy-sauce bottle & pepper/salt wooden shaker
      return (
        <group scale={scale}>
          <mesh position={[0, 0.016, 0]}>
            <boxGeometry args={[0.28, 0.032, 0.18]} />
            <meshStandardMaterial color="#8A4B24" roughness={0.84} />
          </mesh>
          {/* Soy sauce bottle (left) */}
          <group position={[-0.065, 0.032, 0]}>
            <mesh position={[0, 0.075, 0]}>
              <cylinderGeometry args={[0.048, 0.054, 0.15, 10]} />
              <meshStandardMaterial color="#451A03" roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.17, 0]}>
              <cylinderGeometry args={[0.022, 0.035, 0.05, 8]} />
              <meshStandardMaterial color="#78350F" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.205, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.028, 8]} />
              <meshStandardMaterial color="#DC2626" roughness={0.5} />
            </mesh>
          </group>
          {/* Pepper / spice jar (right) */}
          <group position={[0.065, 0.032, 0]}>
            <mesh position={[0, 0.06, 0]}>
              <cylinderGeometry args={[0.046, 0.048, 0.12, 10]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.135, 0]}>
              <cylinderGeometry args={[0.042, 0.042, 0.034, 10]} />
              <meshStandardMaterial color="#D4A373" roughness={0.75} />
            </mesh>
          </group>
        </group>
      );

    case "crop:garlic":
      // Wooden dish with segmented 5-clove garlic bulb & green tip
      return (
        <group scale={scale}>
          <mesh position={[0, 0.022, 0]}>
            <cylinderGeometry args={[0.15, 0.12, 0.042, 12]} />
            <meshStandardMaterial color="#C89B6E" roughness={0.82} />
          </mesh>
          <group position={[0, 0.045, 0]}>
            {[0, 1, 2, 3, 4].map((idx) => {
              const ang = (idx / 5) * Math.PI * 2;
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(ang) * 0.042, 0.055, Math.sin(ang) * 0.042]}
                  scale={[0.85, 1.05, 0.85]}
                >
                  <sphereGeometry args={[0.06, 8, 6]} />
                  <meshStandardMaterial color="#F5EFE6" roughness={0.62} />
                </mesh>
              );
            })}
            <mesh position={[0, 0.125, 0]}>
              <coneGeometry args={[0.048, 0.08, 8]} />
              <meshStandardMaterial color="#E7D8C5" roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.175, 0]}>
              <cylinderGeometry args={[0.012, 0.018, 0.05, 6]} />
              <meshStandardMaterial color="#22C55E" roughness={0.72} />
            </mesh>
          </group>
        </group>
      );

    case "crop:scallion":
      // Neatly bundled fresh green-and-white scallion stalks on a plate
      return (
        <group scale={scale}>
          <mesh position={[0, 0.022, 0]}>
            <boxGeometry args={[0.28, 0.036, 0.18]} />
            <meshStandardMaterial color="#FAF3E3" roughness={0.62} />
          </mesh>
          {[-0.04, 0, 0.04].map((zOff, idx) => (
            <group key={idx} position={[0, 0.062, zOff]} rotation={[0, 0.08 * (idx - 1), Math.PI / 2]}>
              <mesh position={[0, -0.075, 0]}>
                <cylinderGeometry args={[0.02, 0.024, 0.09, 7]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.04, 0]}>
                <cylinderGeometry args={[0.014, 0.02, 0.15, 7]} />
                <meshStandardMaterial color={idx === 1 ? "#16A34A" : "#22C55E"} roughness={0.68} />
              </mesh>
            </group>
          ))}
          {/* Straw tie band */}
          <mesh position={[-0.02, 0.062, 0]}>
            <boxGeometry args={[0.022, 0.052, 0.125]} />
            <meshStandardMaterial color="#D97706" roughness={0.85} />
          </mesh>
        </group>
      );

    case "crop:carrot":
      // Pair of tapered orange carrots with leafy green tops
      return (
        <group scale={scale}>
          <mesh position={[0, 0.022, 0]}>
            <boxGeometry args={[0.28, 0.036, 0.19]} />
            <meshStandardMaterial color="#FAF3E3" roughness={0.62} />
          </mesh>
          {[-0.035, 0.04].map((zOff, idx) => (
            <group
              key={idx}
              position={[0.01, 0.065, zOff]}
              rotation={[0, idx === 0 ? 0.15 : -0.18, Math.PI / 2]}
            >
              <mesh position={[0, 0.01, 0]}>
                <coneGeometry args={[0.038, 0.19, 8]} />
                <meshStandardMaterial color="#F97316" roughness={0.58} />
              </mesh>
              <mesh position={[0, -0.105, 0]}>
                <sphereGeometry args={[0.034, 7, 6]} />
                <meshStandardMaterial color="#22C55E" roughness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "fish:any":
      // Whole silver-blue river fish resting on a green banana-leaf dish
      return (
        <group scale={scale}>
          <mesh position={[0, 0.022, 0]}>
            <boxGeometry args={[0.3, 0.032, 0.2]} />
            <meshStandardMaterial color="#15803D" roughness={0.75} />
          </mesh>
          <group position={[0, 0.068, 0]}>
            {/* Fish body */}
            <mesh scale={[1.65, 0.58, 0.85]}>
              <sphereGeometry args={[0.072, 10, 8]} />
              <meshStandardMaterial color="#38BDF8" metalness={0.22} roughness={0.38} />
            </mesh>
            {/* Tail fin */}
            <mesh position={[-0.13, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.052, 0.065, 4]} />
              <meshStandardMaterial color="#0284C7" roughness={0.48} />
            </mesh>
            {/* Eye */}
            <mesh position={[0.082, 0.016, 0.042]}>
              <sphereGeometry args={[0.014, 6, 6]} />
              <meshBasicMaterial color="#18181B" />
            </mesh>
          </group>
        </group>
      );

    case "crop:cabbage":
      // Crisp leafy napa cabbage resting on ceramic dish
      return (
        <group scale={scale}>
          <mesh position={[0, 0.022, 0]}>
            <cylinderGeometry args={[0.155, 0.125, 0.042, 12]} />
            <meshStandardMaterial color="#FAF3E3" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.09, 0]} scale={[1.15, 0.88, 1.0]}>
            <sphereGeometry args={[0.088, 10, 8]} />
            <meshStandardMaterial color="#86EFAC" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.085, 0.055]} scale={[0.78, 0.68, 0.5]}>
            <sphereGeometry args={[0.068, 8, 6]} />
            <meshStandardMaterial color="#FEFCE8" roughness={0.68} />
          </mesh>
        </group>
      );

    case "crop:ginger":
      // Branched golden-tan ginger rhizome on wooden dish
      return (
        <group scale={scale}>
          <mesh position={[0, 0.022, 0]}>
            <cylinderGeometry args={[0.15, 0.12, 0.042, 12]} />
            <meshStandardMaterial color="#C89B6E" roughness={0.82} />
          </mesh>
          {[
            [0, 0.072, 0, 0.062],
            [-0.065, 0.068, 0.02, 0.048],
            [0.068, 0.074, -0.02, 0.05],
          ].map(([gx, gy, gz, gr], idx) => (
            <mesh key={idx} position={[gx, gy, gz]} scale={[1.2, 0.72, 0.9]}>
              <sphereGeometry args={[gr, 8, 6]} />
              <meshStandardMaterial color="#D99B52" roughness={0.74} />
            </mesh>
          ))}
        </group>
      );

    case "crop:chili":
      // Pair of glossy red chili peppers on white porcelain tray
      return (
        <group scale={scale}>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.26, 0.032, 0.18]} />
            <meshStandardMaterial color="#FAF3E3" roughness={0.58} />
          </mesh>
          {[-0.038, 0.038].map((cz, idx) => (
            <group key={idx} position={[0, 0.055, cz]} rotation={[0, idx === 0 ? 0.15 : -0.18, Math.PI / 2]}>
              <mesh>
                <coneGeometry args={[0.028, 0.19, 8]} />
                <meshStandardMaterial color="#DC2626" roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.105, 0]}>
                <cylinderGeometry args={[0.01, 0.018, 0.04, 6]} />
                <meshStandardMaterial color="#16A34A" roughness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      );

    default:
      // Specialty mushroom or valley herb on ceramic dish
      return (
        <group scale={scale}>
          <mesh position={[0, 0.022, 0]}>
            <cylinderGeometry args={[0.15, 0.12, 0.042, 12]} />
            <meshStandardMaterial color="#FAF3E3" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.068, 0]}>
            <cylinderGeometry args={[0.035, 0.048, 0.075, 8]} />
            <meshStandardMaterial color="#FEF3C7" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.112, 0]} scale={[1.2, 0.65, 1.2]}>
            <sphereGeometry args={[0.072, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color="#A855F7" roughness={0.55} />
          </mesh>
        </group>
      );
  }
});
IngredientModel3D.displayName = "IngredientModel3D";

/**
 * Distinct pleated crescent/purse 3D Pangsit dumpling model (reused on wrapping board,
 * held preview, boiling pot, and frying wok).
 */
export const PleatedPangsit3D: React.FC<{
  color?: string;
  crestColor?: string;
  scale?: number;
  materialRef?: React.RefObject<THREE.MeshStandardMaterial | null>;
}> = React.memo(({ color = "#FEF3C7", crestColor = "#FDE68A", scale = 1, materialRef }) => {
  return (
    <group scale={scale}>
      {/* Plump rounded belly */}
      <mesh position={[0, 0.055, 0]} scale={[1.22, 0.78, 0.92]}>
        <sphereGeometry args={[0.095, 12, 10]} />
        <meshStandardMaterial ref={materialRef} color={color} roughness={0.55} />
      </mesh>
      {/* Crimped top fan crest (3 neat pleats) */}
      {[-0.048, 0, 0.048].map((px, idx) => (
        <mesh
          key={idx}
          position={[px, 0.115, 0]}
          rotation={[0, 0, -px * 3.5]}
          scale={[0.85, 1.15, 0.45]}
        >
          <coneGeometry args={[0.042, 0.068, 6]} />
          <meshStandardMaterial color={crestColor} roughness={0.58} />
        </mesh>
      ))}
    </group>
  );
});
PleatedPangsit3D.displayName = "PleatedPangsit3D";

/**
 * Finished steaming Pangsit dish (ceramic broth bowl or golden crispy plate) held ready to serve.
 */
export const CookedPangsitDish3D: React.FC<{
  method: PangsitCookMethod;
  scale?: number;
}> = React.memo(({ method, scale = 1 }) => {
  if (method === "boil") {
    return (
      <group scale={scale}>
        {/* Ceramic noodle/soup bowl */}
        <mesh position={[0, 0.045, 0]}>
          <cylinderGeometry args={[0.21, 0.13, 0.12, 14]} />
          <meshStandardMaterial color="#B45309" roughness={0.48} />
        </mesh>
        <mesh position={[0, 0.102, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.205, 0.014, 6, 16]} />
          <meshStandardMaterial color="#FEF3C7" roughness={0.42} />
        </mesh>
        {/* Golden savory broth */}
        <mesh position={[0, 0.095, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.19, 14]} />
          <meshStandardMaterial color="#FBBF24" roughness={0.22} />
        </mesh>
        {/* Two plump boiled pangsits + scallion garnish */}
        <group position={[-0.065, 0.075, 0.02]} rotation={[0, 0.4, 0]}>
          <PleatedPangsit3D color="#FFFBEB" crestColor="#FEF3C7" scale={0.72} />
        </group>
        <group position={[0.065, 0.075, -0.02]} rotation={[0, -0.5, 0]}>
          <PleatedPangsit3D color="#FFFBEB" crestColor="#FEF3C7" scale={0.72} />
        </group>
        <mesh position={[0, 0.105, 0.06]}>
          <boxGeometry args={[0.025, 0.01, 0.025]} />
          <meshStandardMaterial color="#22C55E" />
        </mesh>
      </group>
    );
  }

  return (
    <group scale={scale}>
      {/* White serving plate */}
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.22, 0.17, 0.036, 14]} />
        <meshStandardMaterial color="#FAF3E3" roughness={0.45} />
      </mesh>
      {/* Two crispy golden fried pangsits */}
      <group position={[-0.065, 0.035, 0.02]} rotation={[0, 0.35, 0]}>
        <PleatedPangsit3D color="#F59E0B" crestColor="#D97706" scale={0.78} />
      </group>
      <group position={[0.065, 0.035, -0.02]} rotation={[0, -0.45, 0]}>
        <PleatedPangsit3D color="#F59E0B" crestColor="#D97706" scale={0.78} />
      </group>
      {/* Tiny red chili dipping bowl */}
      <mesh position={[0, 0.048, 0.11]}>
        <cylinderGeometry args={[0.042, 0.032, 0.034, 10]} />
        <meshStandardMaterial color="#DC2626" roughness={0.35} />
      </mesh>
    </group>
  );
});
CookedPangsitDish3D.displayName = "CookedPangsitDish3D";
