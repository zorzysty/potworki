import type { VillageState } from "./village"
import { buildingLevel } from "./village"

// Kosmetyka per-potworek (Sklepik, plan 013): kapelusze i aury kupowane raz
// za iskierki, zakładane DOWOLNEMU posiadanemu potworkowi (ubieranie jest
// darmowe i nielimitowane — hojność trzyma zabawę w przebieranki, nie grind).
// Katalog jest append-friendly: nowe przedmioty = nowe wpisy + art, zero zmian
// schematu zapisu (id to stabilne stringi). To zaprojektowany powtarzalny zlew
// iskierek po komplecie wioski i kolekcji.
//
// Czysty moduł: bez losowości, zegara i DOM. Jednokierunkowy import
// z village.ts (buildingLevel) — bez cyklu.

export type CosmeticSlot = "hat" | "aura" | "frame" | "background"
// Kolejność i etykiety działów — wspólne dla półek Sklepiku i garderoby.
export const COSMETIC_SLOTS: readonly { slot: CosmeticSlot; label: string }[] =
	[
		{ slot: "hat", label: "Kapelusze" },
		{ slot: "aura", label: "Aury" },
		{ slot: "background", label: "Tła" },
		{ slot: "frame", label: "Ramka" },
	]
export type CosmeticId = string // stabilne kebab-case id, NIGDY nie zmieniać

export interface CosmeticDef {
	id: CosmeticId
	name: string
	slot: CosmeticSlot
	tier: 1 | 2 | 3 // dostępny gdy poziom sklepiku >= tier
	cost: number
	// Pola ramek (slot "frame", plan 014) — oprawa karty kolekcjonerskiej:
	// cardClasses podstawia się za CARD_THEME[rarity].card na kontenerze modala
	// ORAZ za rzadkościowy kolor krawędzi kafla siatki (statycznie, bez anim-glow;
	// rzadkość zostaje czytelna przez wstążkę RARITY_META.badge na karcie),
	// cornerEmoji to opcjonalne emoji w GÓRNYCH rogach okna z artem.
	cardClasses?: string
	cornerEmoji?: string
}

// Pierwsza dostawa: 11 przedmiotów = 286✨ (tiery 31 + 105 + 150).
// (aura-iskier wycofana po premierze — v12→v13 zwraca właścicielom 60✨.)
// Ceny poniżej cen L3 budynków — kapelusz nigdy nie przebija ulepszenia Zamku.
// Nazwy wolno edytować dowolnie; id zamrożone (persystowane w zapisie).
export const COSMETICS: readonly CosmeticDef[] = [
	{
		id: "czapka-z-pomponem",
		name: "Czapka z pomponem",
		slot: "hat",
		tier: 1,
		cost: 5,
	},
	{ id: "kokarda", name: "Kokarda", slot: "hat", tier: 1, cost: 6 },
	{
		id: "kapelusz-slomkowy",
		name: "Kapelusz słomkowy",
		slot: "hat",
		tier: 1,
		cost: 8,
	},
	{
		id: "czapka-urodzinowa",
		name: "Czapka urodzinowa",
		slot: "hat",
		tier: 1,
		cost: 12,
	},
	{ id: "melonik", name: "Melonik", slot: "hat", tier: 2, cost: 15 },
	{ id: "wianek", name: "Wianek", slot: "hat", tier: 2, cost: 20 },
	{
		id: "aura-serduszek",
		name: "Aura serduszek",
		slot: "aura",
		tier: 2,
		cost: 30,
	},
	{
		id: "aura-gwiazdek",
		name: "Aura gwiazdek",
		slot: "aura",
		tier: 2,
		cost: 40,
	},
	{
		id: "kapelusz-czarodzieja",
		name: "Kapelusz czarodzieja",
		slot: "hat",
		tier: 3,
		cost: 45,
	},
	{
		id: "korona-lodowa",
		name: "Korona lodowa",
		slot: "hat",
		tier: 3,
		cost: 50,
	},
	{ id: "aura-teczy", name: "Aura tęczy", slot: "aura", tier: 3, cost: 55 },
	// Ramki kart kolekcjonerskich (plan 014): oprawa modala posiadanego
	// potworka, kupowana raz, zakładana per potworek (slot "frame").
	// Nazwy wolno edytować dowolnie; id zamrożone (persystowane w zapisie).
	// Razem 140✨ (testowany przedział sumy katalogu w cosmetics.test.ts).
	{
		id: "rama-kwiatki",
		name: "Ramka w Kwiatki",
		slot: "frame",
		tier: 1,
		cost: 15,
		cardClasses: "border-rose-300",
		cornerEmoji: "🌸",
	},
	{
		id: "rama-serduszka",
		name: "Ramka z Serduszek",
		slot: "frame",
		tier: 1,
		cost: 20,
		cardClasses: "border-pink-400",
		cornerEmoji: "💖",
	},
	{
		// złota oprawa = legendarny szyk (anim-glow) dla KAŻDEGO ulubieńca
		id: "rama-zlota",
		name: "Złota Rama",
		slot: "frame",
		tier: 1,
		cost: 25,
		cardClasses: "anim-glow border-amber-400",
	},
	{
		id: "rama-gwiezdna",
		name: "Gwiezdna Rama",
		slot: "frame",
		tier: 2,
		cost: 30,
		cardClasses: "border-indigo-400",
		cornerEmoji: "✨",
	},
	{
		// tęczowy gradient krawędzi: klasa .frame-teczowa w styles.css
		// (padding-box trick — Tailwind nie umie gradientować border-color)
		id: "rama-teczowa",
		name: "Tęczowa Rama",
		slot: "frame",
		tier: 3,
		cost: 50,
		cardClasses: "frame-teczowa border-transparent",
	},
	// Tła (slot "background"): scenka ZA potworkiem na karcie kolekcji i u
	// bohatera na Home (warstwa całej sceny hero). Scenki SVG w
	// components/BackgroundArt.tsx (SCENES).
	{ id: "tlo-laka", name: "Tło: Łąka", slot: "background", tier: 1, cost: 20 },
	{
		id: "tlo-noc",
		name: "Tło: Gwiaździsta noc",
		slot: "background",
		tier: 2,
		cost: 35,
	},
	{
		id: "tlo-podwodne",
		name: "Tło: Podwodny świat",
		slot: "background",
		tier: 2,
		cost: 40,
	},
	{
		id: "tlo-kosmos",
		name: "Tło: Kosmos",
		slot: "background",
		tier: 3,
		cost: 60,
	},
	{
		id: "tlo-zima",
		name: "Tło: Zimowa kraina",
		slot: "background",
		tier: 2,
		cost: 40,
	},
	{
		id: "tlo-slodycze",
		name: "Tło: Kraina słodyczy",
		slot: "background",
		tier: 3,
		cost: 55,
	},
	// Druga dostawa: 14 przedmiotów = 434✨. Kupowanie kończyło się długo
	// przed kolekcją (plans/032: po ~250 rundach iskierki przepadały na capie),
	// więc sklepik dostaje nowy towar w każdym dziale i na każdym poziomie.
	{ id: "kocie-uszy", name: "Kocie uszy", slot: "hat", tier: 1, cost: 10 },
	{
		id: "czapka-kucharza",
		name: "Czapka kucharza",
		slot: "hat",
		tier: 1,
		cost: 12,
	},
	{
		id: "czapka-ze-smiglem",
		name: "Czapka ze śmigłem",
		slot: "hat",
		tier: 1,
		cost: 14,
	},
	{
		id: "kapelusz-pirata",
		name: "Kapelusz pirata",
		slot: "hat",
		tier: 2,
		cost: 22,
	},
	{
		id: "helm-wikinga",
		name: "Hełm wikinga",
		slot: "hat",
		tier: 2,
		cost: 25,
	},
	{
		id: "rog-jednorozca",
		name: "Róg jednorożca",
		slot: "hat",
		tier: 3,
		cost: 55,
	},
	{
		id: "aura-baniek",
		name: "Aura baniek",
		slot: "aura",
		tier: 1,
		cost: 18,
	},
	{ id: "aura-nutek", name: "Aura nutek", slot: "aura", tier: 2, cost: 35 },
	{
		id: "aura-plomykow",
		name: "Aura płomyków",
		slot: "aura",
		tier: 3,
		cost: 50,
	},
	{
		id: "rama-lesna",
		name: "Leśna Rama",
		slot: "frame",
		tier: 1,
		cost: 18,
		cardClasses: "border-emerald-500",
		cornerEmoji: "🍀",
	},
	{
		// cukrowe paski: klasa .frame-cukierkowa w styles.css (jak tęczowa)
		id: "rama-cukierkowa",
		name: "Cukierkowa Rama",
		slot: "frame",
		tier: 3,
		cost: 45,
		cardClasses: "frame-cukierkowa border-transparent",
		cornerEmoji: "🍬",
	},
	{
		id: "tlo-plaza",
		name: "Tło: Plaża",
		slot: "background",
		tier: 1,
		cost: 25,
	},
	{
		id: "tlo-las",
		name: "Tło: Zaczarowany las",
		slot: "background",
		tier: 2,
		cost: 45,
	},
	{
		id: "tlo-dinozaury",
		name: "Tło: Kraina dinozaurów",
		slot: "background",
		tier: 3,
		cost: 60,
	},
]

export const COSMETICS_BY_ID: ReadonlyMap<CosmeticId, CosmeticDef> = new Map(
	COSMETICS.map((c) => [c.id, c]),
)

// Stan garderoby w zapisie (typ tu, store persystuje — wzór VillageState).
export interface CosmeticsState {
	owned: CosmeticId[]
	// monsterId → założone per slot; brak wpisu = nic nie założone
	equipped: Record<number, Partial<Record<CosmeticSlot, CosmeticId>>>
}

export const INITIAL_COSMETICS: CosmeticsState = { owned: [], equipped: {} }

// Poziom sklepiku wprost ze stanu wioski — cienki helper dla UI/akcji.
export function sklepikLevel(v: VillageState): number {
	return buildingLevel(v, "sklepik")
}

export function isOwned(c: CosmeticsState, id: CosmeticId): boolean {
	return c.owned.includes(id)
}

export function equippedFor(
	c: CosmeticsState,
	monsterId: number,
): Partial<Record<CosmeticSlot, CosmeticId>> {
	// Odfiltruj id spoza katalogu (przedmioty wycofane ze sklepiku): osierocone
	// wpisy w zapisie są neutralne zamiast renderować przypadkowy fallback.
	const eq = c.equipped[monsterId] ?? {}
	const out: Partial<Record<CosmeticSlot, CosmeticId>> = {}
	for (const [slot, id] of Object.entries(eq)) {
		if (id && COSMETICS_BY_ID.has(id)) out[slot as CosmeticSlot] = id
	}
	return out
}
