// Configuración de ESLint: el "revisor automático" del código. Señala errores y malas prácticas
// sin ejecutar la aplicación. Aquí se usa para hacer cumplir las reglas de arquitectura del proyecto.
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  // Carpetas y archivos que ESLint no revisa: lo generado automáticamente
  // (dist, coverage, reportes, tipos de la base) y el código compartido con el servidor.
  { ignores: ["dist/", "coverage/", "playwright-report/", "test-results/", "src/lib/database.types.ts", "src/lib/compartido/"] },
  // Reglas recomendadas para TypeScript (detecta errores comunes, como variables sin usar).
  ...tseslint.configs.recommended,
  // Reglas recomendadas para los hooks de React (useState, useEffect...), para usarlos correctamente.
  reactHooks.configs.flat.recommended,
  {
    // Capa de datos (docs/20 §C): las pantallas y componentes no hablan con Supabase; piden a `lib/api/`.
    // Esta regla solo aplica a las pantallas (routes) y componentes, y no a sus archivos de prueba.
    files: ["src/routes/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      // "error" significa que, si alguien rompe la regla, ESLint marca error y no se acepta el código.
      // Así la arquitectura no depende de la memoria del equipo: la revisa una máquina.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // Prohíbe importar el cliente de Supabase directamente en pantallas y componentes.
              // El único camino permitido es lib/api/ (la "puerta única", rpc.ts).
              group: ["**/lib/supabase", "@supabase/supabase-js"],
              message: "Las pantallas no usan el cliente de Supabase: agrega una función en src/lib/api/ (docs/20 §C).",
            },
          ],
        },
      ],
    },
  },
);
