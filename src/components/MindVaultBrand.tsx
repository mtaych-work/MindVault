import { Brain } from "lucide-react";

type MindVaultBrandProps = {
  large?: boolean;
};

export default function MindVaultBrand({ large = false }: MindVaultBrandProps) {
  return (
    <span className={`flex items-center ${large ? "gap-4" : "gap-3"}`}>
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-indigo-900 shadow-sm ${large ? "h-16 w-16" : "h-10 w-10"}`}
      >
        <Brain className={`text-white ${large ? "h-9 w-9" : "h-6 w-6"}`} aria-hidden="true" />
      </span>
      <span
        className={`font-extrabold tracking-tight text-slate-900 dark:text-white ${large ? "text-4xl" : "text-base sm:text-xl"}`}
      >
        Mind<span className="text-teal-600 dark:text-teal-300">Vault</span>
      </span>
    </span>
  );
}

