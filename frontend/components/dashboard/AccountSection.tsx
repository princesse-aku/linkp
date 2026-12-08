"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { Notify, Section, btnGhost } from "./ui";

export default function AccountSection({ notify, onDeleted }: { notify: Notify; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);

  async function exportData() {
    setBusy(true);
    try {
      const data = await api<unknown>("/account/export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "linkp-mes-donnees.json";
      document.body.appendChild(a); // certains navigateurs ignorent le clic sur un lien hors du document
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify("ok", "Export téléchargé : linkp-mes-donnees.json");
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm("Supprimer définitivement ton compte et toutes tes données (posts, médias, agenda) ? Cette action est irréversible.")) return;
    setBusy(true);
    try {
      await api<void>("/account", { method: "DELETE" });
      onDeleted();
    } catch (err) {
      notify("error", errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Section title="Mes données" hint="Télécharge une copie de tes données ou supprime ton compte.">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={exportData} disabled={busy} className={btnGhost}>
          Exporter mes données
        </button>
        <button
          type="button"
          onClick={deleteAccount}
          disabled={busy}
          className="rounded-lg border border-red-300 bg-white px-4 py-2.5 text-base font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Supprimer mon compte
        </button>
      </div>
    </Section>
  );
}
