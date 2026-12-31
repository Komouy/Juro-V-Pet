/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "domain-no-framework",
      comment: "Domain logic must remain pure TypeScript independent of UI, stores, or adapters.",
      severity: "error",
      from: { path: "^src/domain" },
      to: {
        path: "^src/(components|pages|stores|services|features|app)/",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "data-no-ui-or-stores",
      comment: "Static data catalogs must not depend on UI, stores, or application services.",
      severity: "error",
      from: { path: "^src/data" },
      to: {
        path: "^src/(components|pages|stores|services|features|app)/",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "ports-no-adapters",
      comment: "Port interfaces must remain decoupled from concrete adapters, stores, and UI.",
      severity: "error",
      from: { path: "^src/ports" },
      to: {
        path: "^src/(components|pages|stores|services|features|application|app)/",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "core-no-upper-layers",
      comment: "Core primitives (event bus, controls, sync helpers) must not depend on stores, services, features, or UI.",
      severity: "error",
      from: { path: "^src/core" },
      to: {
        path: "^src/(components|pages|stores|services|features|application|app)/",
      },
    },
    {
      name: "engine-no-upper-layers",
      comment: "3D, physics, and audio engine modules must not import Zustand stores, services, or UI components.",
      severity: "error",
      from: { path: "^src/engine" },
      to: {
        path: "^src/(components|pages|stores|services|features|application|app)/",
      },
    },
    {
      name: "services-no-ui-or-features",
      comment: "Infrastructure services must not depend on UI components, pages, or feature modules.",
      severity: "error",
      from: { path: "^src/services" },
      to: {
        path: "^src/(components|pages|features|app)/",
      },
    },
    {
      name: "components-no-pages",
      comment: "Reusable UI components must not import page-level modules.",
      severity: "error",
      from: { path: "^src/components" },
      to: {
        path: "^src/(pages|app)/",
      },
    },
    {
      name: "no-circular",
      comment: "Warn on circular dependencies to keep module boundaries clean.",
      severity: "warn",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: {
      path: "node_modules",
    },
    tsPreCompilationDeps: false,
    parser: "swc",
    tsConfig: {
      fileName: "tsconfig.app.json",
    },
  },
};
