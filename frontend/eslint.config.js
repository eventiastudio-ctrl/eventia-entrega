import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  { ignores: ["dist/", "coverage/", "playwright-report/", "test-results/", "src/lib/database.types.ts", "src/lib/compartido/"] },
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    // Capa de datos (docs/20 §C): las pantallas y componentes no hablan con Supabase; piden a `lib/api/`.
    files: ["src/routes/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/lib/supabase", "@supabase/supabase-js"],
              message: "Las pantallas no usan el cliente de Supabase: agrega una función en src/lib/api/ (docs/20 §C).",
            },
          ],
        },
      ],
    },
  },
);
