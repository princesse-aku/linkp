"use client";

import Link from "next/link";
import { useDashboard } from "./DashboardProvider";

// Point d'entrée de la génération : mène à la page où l'on choisit thèmes, tons et période.
// Pendant une rédaction en cours, le lien est remplacé par un bouton inactif.
export default function GenerateLink({
  className,
  children,
  title,
  ariaLabel,
}: {
  className: string;
  children: React.ReactNode;
  title?: string;
  ariaLabel?: string;
}) {
  const { gen } = useDashboard();
  if (gen.busy) {
    return (
      <button type="button" disabled title="Rédaction en cours" aria-label={ariaLabel} className={`${className} cursor-not-allowed opacity-60`}>
        {children}
      </button>
    );
  }
  return (
    <Link href="/dashboard/generate" title={title} aria-label={ariaLabel} className={className}>
      {children}
    </Link>
  );
}
