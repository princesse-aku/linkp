"use client";

import { useState } from "react";
import AiKeyForm from "@/components/AiKeyForm";
import { IconCheck } from "@/components/Icons";
import { api, errorMessage } from "@/lib/api";
import type { AiKeyStatus, Profile } from "@/lib/types";
import { Notify, Section, btnPrimary, input } from "./ui";

export default function ProfileSection({
  profile,
  onChange,
  aiKey,
  onAiKey,
  notify,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
  aiKey: AiKeyStatus;
  onAiKey: (s: AiKeyStatus) => void;
  notify: Notify;
}) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => onChange({ ...profile, [key]: value });

  async function save() {
    setBusy(true);
    setSaved(false);
    try {
      onChange(await api<Profile>("/profile", { method: "PUT", body: JSON.stringify(profile) }));
      notify("ok", "Informations enregistrées.");
      setSaved(true);
      setTimeout(() => setSaved(false), 3500);
    } catch (err) {
      notify("error", errorMessage(err));
    }
    setBusy(false);
  }

  return (
    <>
      <Section
        id="ia"
        title="Ta clé RodiumAI"
        hint="LinkP écrit avec RodiumAI. Utilise ta propre clé : elle est vérifiée, chiffrée, et tu gères ta consommation chez RodiumAI."
      >
        <AiKeyForm status={aiKey} onChange={onAiKey} />
        {!aiKey.configured && (
          <p className="text-base text-stone-500">
            Pas encore de clé ?{" "}
            <a href="https://www.rodiumai.io/docs" target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline">
              Consulte la documentation RodiumAI
            </a>
            .
          </p>
        )}
      </Section>

      <Section id="profil" title="Tes informations" hint="Ces infos aident à personnaliser tes posts.">
        <div className="grid gap-4 sm:grid-cols-2">
          <input className={input} placeholder="Nom complet" value={profile.full_name} onChange={(e) => set("full_name", e.target.value)} />
          <input className={input} placeholder="Poste / métier" value={profile.job_title} onChange={(e) => set("job_title", e.target.value)} />
          <input className={input} placeholder="Secteur d'activité" value={profile.industry} onChange={(e) => set("industry", e.target.value)} />
          <select className={input} value={profile.language} onChange={(e) => set("language", e.target.value as Profile["language"])}>
            <option value="fr">Rédiger en français</option>
            <option value="en">Rédiger en anglais</option>
          </select>
        </div>
        <textarea
          className={input}
          rows={3}
          maxLength={1500}
          placeholder="Quelques mots sur toi et ton audience"
          value={profile.bio}
          onChange={(e) => set("bio", e.target.value)}
        />
        <button type="button" onClick={save} disabled={busy} className={btnPrimary}>
          {busy ? (
            "Enregistrement…"
          ) : saved ? (
            <span className="inline-flex items-center gap-2">
              <IconCheck className="h-4 w-4" /> Enregistré
            </span>
          ) : (
            "Enregistrer mes informations"
          )}
        </button>
      </Section>
    </>
  );
}
