import { FlatCompat } from "@eslint/eslintrc";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({ baseDirectory: __dirname });

const config = [
  { ignores: [".next/**", "node_modules/**", "public/sw.js", "public/workbox-*.js", "next-env.d.ts", ".claude/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "react/no-unescaped-entities": "off",
      "@typescript-eslint/no-require-imports": "off",
      // CLAUDE.md: Lucide icons SIEMPRE strokeWidth={1.5}. Regla custom
      // que falla cualquier literal numérico ≠ 1.5 dentro de
      // strokeWidth={...}. Acepta variables/expresiones dinámicas.
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXAttribute[name.name='strokeWidth'] > JSXExpressionContainer > Literal[value!=1.5]",
          message:
            "Lucide icons deben usar strokeWidth={1.5} (regla del ecosistema en CLAUDE.md).",
        },
        // Un efecto sin llaves devuelve lo que devuelva su única línea, y React
        // lo toma por su limpieza. En Chrome, scrollIntoView devuelve una
        // promesa: la pantalla se cae al salir.
        {
          selector:
            "CallExpression[callee.name=/^use(Layout)?Effect$/] > ArrowFunctionExpression[body.type!='BlockStatement']",
          message: "Escribe el efecto con llaves: solo puede devolver su función de limpieza.",
        },
        // Safari no entiende (?<=…) ni (?<!…) antes de iOS 16.4, y ahí no falla
        // solo esa expresión: no abre ninguna pantalla que la cargue.
        {
          selector: "Literal[regex.pattern=/\\(\\?<[=!]/]",
          message: "Escribe la expresión sin (?<=…) ni (?<!…): los iPhone con iOS anterior a 16.4 no la entienden.",
        },
        // Design system: el patrón font-mono+uppercase+tracking en className
        // produce el look "SaaS corporativo" que se eliminó del producto.
        // Usa text-[11px] font-medium en su lugar (ver plan visual en .claude/plans/).
        {
          selector:
            "JSXAttribute[name.name='className'] > Literal[value*='font-mono'][value*='uppercase'][value*='tracking-']",
          message:
            "Evitar font-mono+uppercase+tracking en className (elimina el look 'hecho con IA'). Usa text-[11px] font-medium text-muted-foreground.",
        },
      ],
    },
  },
];

export default config;
