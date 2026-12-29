/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "domain-no-framework",
      comment: "Domain logic must remain pure TypeScript independent of UI, stores, or adapters.",
      severity: "error",
      from: { path: "^src/domain" },
      to: {
        path: "^src/(components|pages|stores|services|features|app)",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "data-no-ui-or-stores",
      comment: "Static data catalogs must not depend on UI, stores, or application services.",
      severity: "error",
      from: { path: "^src/data" },
      to: {
        path: "^src/(components|pages|stores|services|features|app)",
        dependencyTypesNot: ["type-only"],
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
