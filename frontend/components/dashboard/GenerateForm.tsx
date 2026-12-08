"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconSpark } from "@/components/Icons";
import { api, errorMessage } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { useDashboard } from "./DashboardProvider";
import { AiHint, Section, btnDark, btnGhost, input } from "./ui";

const TONES = ["Professionnel", "Inspirant", "Humoristique", "Storytelling", "Pédagogue", "Direct", "Bienveillant", "Provocateur"];

const TIMEZONES = [
  "Europe/Paris",
  "Europe/Brussels",
  "Europe/Zurich",
  "Europe/London",
  "America/Montreal",
  "America/New_York",
  "Africa/Abidjan",
  "Africa/Dakar",
  "Africa/Lagos",
  "Africa/Casablanca",
];

// Le texte saisi est gardé tel quel pendant la frappe (on peut effacer puis taper) ;
// la valeur est ramenée entre 1 et 7 quand on quitte le champ.
function PerWeekInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(String(value));
  }

  function commit() {
    const n = Math.min(7, Math.max(1, parseInt(text, 10) || 1));
    setText(String(n));
    setLastValue(n);
    onChange(n);
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[1-7]"
      maxLength={1}
      className={`${input} mt-1`}
      value={text}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "");
        setText(digits);
        const n = parseInt(digits, 10);
        if (n >= 1 && n <= 7) {
          setLastValue(n);
          onChange(n);
        }
      }}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
    />
  );
}

// Page ouverte par « Générer des posts » : thèmes, tons et période, puis la rédaction démarre.
export default function GenerateForm() {
  const { profile, setProfile, aiKey, gen, notify } = useDashboard();
  const router = useRouter();
  const [themeInput, setThemeInput] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggesting, setSuggesting] = useState(false);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setProfile({ ...profile, [key]: value });

  const addTheme = (raw: string) => {
    const t = raw.trim();
    if (t && !profile.themes.some((x) => x.toLowerCase() === t.toLowerCase())) set("themes", [...profile.themes, t]);
    setSuggestions((s) => s.filter((x) => x !== t));
    setThemeInput("");
  };

  async function suggest() {
    setSuggesting(true);
    try {
      // Les idées se basent sur les infos enregistrées : on enregistre d'abord.
      setProfile(await api<Profile>("/profile", { method: "PUT", body: JSON.stringify(profile) }));
      const { themes } = await api<{ themes: string[] }>("/ai/suggest-themes", { method: "POST" });
      setSuggestions(themes);
    } catch (err) {
      notify("error", errorMessage(err));
    }
    setSuggesting(false);
  }

  const missing = !profile.themes.length ? "Ajoute au moins un thème." : !profile.start_date || !profile.end_date ? "Choisis les dates de début et de fin." : null;
  const timezones = TIMEZONES.includes(profile.timezone) ? TIMEZONES : [profile.timezone, ...TIMEZONES];

  // La rédaction se suit depuis le tableau de bord : on y retourne dès qu'elle démarre.
  const start = () => void gen.generate(() => router.push("/dashboard"));

  return (
    <div className="max-w-3xl space-y-6">
      <Section title="Thèmes" hint="Les sujets sur lesquels tu veux écrire. Pas d'idée ? Laisse l'IA t'en proposer.">
        <div className="flex gap-2">
          <input
            className={input}
            placeholder="Ex : leadership, IA, recrutement…"
            value={themeInput}
            onChange={(e) => setThemeInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTheme(themeInput))}
          />
          <button type="button" onClick={() => addTheme(themeInput)} className={btnDark}>
            Ajouter
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile.themes.map((t) => (
            <span key={t} className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-base text-accent-dark">
              {t}
              <button
                type="button"
                aria-label={`Retirer ${t}`}
                className="-mr-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-lg leading-none hover:bg-white/70"
                onClick={() => set("themes", profile.themes.filter((x) => x !== t))}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <button type="button" onClick={suggest} disabled={suggesting || gen.busy || !aiKey.configured} className={btnGhost}>
          {suggesting ? "Recherche d'idées…" : "Me proposer des thèmes avec l'IA"}
        </button>
        {!aiKey.configured && <AiHint />}
        {suggestions.length > 0 && (
          <div>
            <p className="text-base text-stone-500">Clique pour ajouter :</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addTheme(s)}
                  className="rounded-full border border-dashed border-accent px-3 py-1 text-base text-accent-dark hover:bg-accent-soft"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </Section>

      <Section title="Tons de rédaction" hint="Choisis-en un ou plusieurs.">
        <div className="flex flex-wrap gap-2">
          {TONES.map((t) => {
            const on = profile.tones.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => set("tones", on ? profile.tones.filter((x) => x !== t) : [...profile.tones, t])}
                className={`rounded-full border px-4 py-1.5 text-base ${on ? "border-accent bg-accent text-white" : "border-stone-300 hover:bg-stone-50"}`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Période de programmation" hint="Quand veux-tu publier, et à quelle fréquence ?">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-base">
            Du
            <input type="date" className={`${input} mt-1`} value={profile.start_date ?? ""} onChange={(e) => set("start_date", e.target.value || null)} />
          </label>
          <label className="text-base">
            Au
            <input type="date" className={`${input} mt-1`} value={profile.end_date ?? ""} onChange={(e) => set("end_date", e.target.value || null)} />
          </label>
          <label className="text-base">
            Posts par semaine
            <PerWeekInput value={profile.posts_per_week} onChange={(n) => set("posts_per_week", n)} />
          </label>
          <label className="text-base">
            Heure de publication
            <input type="time" className={`${input} mt-1`} value={profile.publish_time?.slice(0, 5) ?? ""} onChange={(e) => set("publish_time", e.target.value || null)} />
          </label>
          <label className="text-base sm:col-span-2">
            Fuseau horaire
            <select className={`${input} mt-1`} value={profile.timezone} onChange={(e) => set("timezone", e.target.value)}>
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Section>

      <div className="space-y-2">
        <button
          type="button"
          onClick={start}
          disabled={!gen.canGenerate}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-7 text-base font-semibold text-white shadow-sm hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          <IconSpark className="h-5 w-5" />
          Générer mes posts
        </button>
        {!aiKey.configured ? <AiHint /> : missing && <p className="text-base text-stone-500">{missing}</p>}
      </div>
    </div>
  );
}
