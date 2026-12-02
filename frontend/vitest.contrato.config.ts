import { defineConfig } from "vitest/config";

// Pruebas de contrato (necesitan el repo completo: docs/ y backend/). Ver tests-contrato/.
export default defineConfig({ test: { include: ["tests-contrato/**/*.test.ts"], environment: "node" } });
