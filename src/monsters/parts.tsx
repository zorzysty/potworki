// Części potworków. Wygląd „winylowej zabawki": światło z lewej góry, bryła i
// sierp cienia z jednego gradientu, kontur w ciemniejszym tonie palety.
//
// BUDŻET WYDAJNOŚCI (kolekcja i wioska rysują dziesiątki sztuk naraz): kształty
// o tym samym wypełnieniu są sklejone w JEDNĄ ścieżkę (`dot`/`star4`/`both`),
// liczoną raz jako stała modułu, nigdy w renderze; zero filtrów, masek i
// rozmyć — miękkość dają wyłącznie gradienty.

export interface Palette {
	light: string // rozświetlenie bryły (lewa góra)
	base: string
	shade: string // cień bryły (prawy dół)
	belly: string
	accent: string
	outline: string
	iris: string
	glow: string // jasny dół tęczówki
}

// 0–5 zwykłe, 6 galaktyczna (epickie), 7 tęczowa (legendarne — tu rączki,
// stópki i powieki; tułów i pozostałe rody mają kolory w legends.tsx)
export const PALETTES: Palette[] = [
	{
		light: "#C2F5CC",
		base: "#7FD99C",
		shade: "#48B077",
		belly: "#EFFCE9",
		accent: "#2F9A5F",
		outline: "#216B45",
		iris: "#1F8A5B",
		glow: "#7BE8A0",
	},
	{
		light: "#FFD9A8",
		base: "#FFAA66",
		shade: "#EC7A3C",
		belly: "#FFF0DC",
		accent: "#DC6526",
		outline: "#A24A1B",
		iris: "#B4531A",
		glow: "#FFB454",
	},
	{
		light: "#BDEBFF",
		base: "#6FC3F5",
		shade: "#3C92DA",
		belly: "#E9F8FF",
		accent: "#2C78C4",
		outline: "#22588F",
		iris: "#1F6FC0",
		glow: "#6FD6FF",
	},
	{
		light: "#FFF2A6",
		base: "#FFD54A",
		shade: "#F0A51F",
		belly: "#FFF9DC",
		accent: "#DD8E12",
		outline: "#94650B",
		iris: "#A8650C",
		glow: "#FFCB3D",
	},
	{
		light: "#FFD0E2",
		base: "#FF94BC",
		shade: "#E85F98",
		belly: "#FFEFF5",
		accent: "#D9468A",
		outline: "#A03468",
		iris: "#B93A8C",
		glow: "#FF9AD5",
	},
	{
		light: "#DDD0FF",
		base: "#B19BF7",
		shade: "#8262E2",
		belly: "#F2ECFF",
		accent: "#6C48E0",
		outline: "#4E35AB",
		iris: "#5B3FD0",
		glow: "#A9A0FF",
	},
	{
		light: "#9A78E8",
		base: "#5F47A8",
		shade: "#2C2060",
		belly: "#9C86E0",
		accent: "#FFD95E",
		outline: "#271B55",
		iris: "#7A3FD6",
		glow: "#FF8CF0",
	},
	{
		light: "#F3EBFF",
		base: "#CFC0FF",
		shade: "#9C86EE",
		belly: "#FFFDF7",
		accent: "#FF4F86",
		outline: "#5F45C4",
		iris: "#7C4DFF",
		glow: "#FF9ADF",
	},
]

const INK = "#2A2140"

const BODY_PATHS = [
	// blob
	"M100 42 C130 38 158 60 162 95 C166 130 158 168 128 178 C110 184 90 184 72 178 C42 168 34 130 38 95 C42 60 70 46 100 42 Z",
	// kula
	"M100 42 C139 42 170 73 170 112 C170 151 139 182 100 182 C61 182 30 151 30 112 C30 73 61 42 100 42 Z",
	// gruszka
	"M100 45 C118 45 130 58 132 78 C150 90 162 115 162 138 C162 168 134 182 100 182 C66 182 38 168 38 138 C38 115 50 90 68 78 C70 58 82 45 100 45 Z",
	// fasolka
	"M88 45 C120 38 152 60 158 95 C164 130 150 170 115 180 C80 190 48 168 44 135 C40 105 50 88 62 78 C70 60 72 49 88 45 Z",
	// wysoki
	"M100 40 C130 40 148 52 148 80 L148 150 C148 172 128 184 100 184 C72 184 52 172 52 150 L52 80 C52 52 70 40 100 40 Z",
	// pyzaty kwadrat
	"M100 50 C135 50 160 60 162 90 L164 140 C164 170 140 180 100 180 C60 180 36 170 36 140 L38 90 C40 60 65 50 100 50 Z",
]

// Punkty zaczepienia per kształt tułowia: [lewy bark x, prawy bark x, y barków,
// przesunięcie uszu/rogów do środka, przesunięcie korony/czułka w dół]
const ANCHORS: [number, number, number, number, number][] = [
	[42, 159, 120, 0, 0],
	[34, 166, 122, 0, 0],
	[45, 155, 122, 9, 2],
	[46, 157, 120, 4, 1],
	[54, 146, 120, 2, 0],
	[40, 161, 122, -4, 6],
]

export function bodyPath(body: number): string {
	return BODY_PATHS[body] ?? (BODY_PATHS[0] as string)
}

export function anchors(body: number) {
	return ANCHORS[body] ?? (ANCHORS[0] as (typeof ANCHORS)[0])
}

export const n = (v: number, digits = 1) =>
	Math.round(v * 10 ** digits) / 10 ** digits

// koło jako fragment `d` — wiele kół w jednym węźle DOM
export const dot = (x: number, y: number, r: number) =>
	`M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`

// czteroramienna gwiazdka jako fragment `d`
export const star4 = (x: number, y: number, r: number) => {
	const k = r * 0.24
	return `M${x} ${n(y - r)}Q${n(x + k)} ${n(y - k)} ${n(x + r)} ${y}Q${n(x + k)} ${n(y + k)} ${x} ${n(y + r)}Q${n(x - k)} ${n(y + k)} ${n(x - r)} ${y}Q${n(x - k)} ${n(y - k)} ${x} ${n(y - r)}Z`
}

// Przesuwa ścieżkę, opcjonalnie odbijając ją w poziomie. Tylko komendy
// bezwzględne z parami „x y" (M/L/C/Q/Z) — łuki `a` i `H`/`V` tu nie wejdą.
const place = (d: string, dx: number, dy: number, mirror = false) =>
	d.replace(
		/(-?[\d.]+) (-?[\d.]+)/g,
		(_, x, y) => `${n(dx + (mirror ? -x : +x))} ${n(dy + +y)}`,
	)

// lewy kształt + jego odbicie względem osi potworka, w jednym `d`
export const both = (d: string, dx = 0, dy = 0) =>
	place(d, dx, dy) + place(d, 200 - dx, dy, true)

// Bryła i sierp cienia: światło z lewej góry, ostry próg = krawędź sierpa
export function SkinGradient({
	id,
	palette,
}: {
	id: string
	palette: Pick<Palette, "light" | "base" | "shade">
}) {
	return (
		<radialGradient id={id} cx="0.34" cy="0.24" r="0.86">
			<stop offset="0" stopColor={palette.light} />
			<stop offset="0.46" stopColor={palette.base} />
			<stop offset="0.73" stopColor={palette.base} />
			<stop offset="0.78" stopColor={palette.shade} />
		</radialGradient>
	)
}

// Połysk na czole
export function Gloss({ body }: { body: number }) {
	const inset = anchors(body)[3]
	return (
		<path
			d="M57 84C57 70 66 58 79 54C84 53 85 58 81 61C72 66 67 73 65 84C64 90 57 90 57 84Z"
			transform={`translate(${body === 4 ? 4 : inset} ${body === 5 ? 6 : inset})`}
			fill="#fff"
			opacity={0.55}
		/>
	)
}

const ARM_DOWN =
	"M10 -10C-6 -10 -20 6 -21 20C-22 32 -7 35 -2 25C1 18 6 14 12 14Z"
const ARM_UP =
	"M10 12C-6 12 -20 -4 -23 -20C-25 -32 -10 -36 -5 -25C-2 -17 4 -13 12 -12Z"

// [body][mouth]
const ARMS = ANCHORS.map(([left, right, y]) =>
	[0, 1, 2, 3].map(
		(mouth) =>
			place(mouth === 1 ? ARM_UP : ARM_DOWN, left, y) +
			place(mouth === 1 || mouth === 3 ? ARM_UP : ARM_DOWN, right, y, true),
	),
)

// Rączki za tułowiem. Poza wynika z buzi: śmiech = ręce w górę, język = macha.
export function Arms({
	body,
	mouth,
	palette,
	fill,
}: {
	body: number
	mouth: number
	palette: Palette
	fill: string
}) {
	return (
		<path
			d={ARMS[body]?.[mouth]}
			fill={fill}
			stroke={palette.outline}
			strokeWidth={4.5}
			strokeLinejoin="round"
		/>
	)
}

const TOENAILS =
	dot(60, 186, 3.6) +
	dot(71.5, 187, 3.6) +
	dot(83, 186, 3.6) +
	dot(117, 186, 3.6) +
	dot(128.5, 187, 3.6) +
	dot(140, 186, 3.6)

// Stópki przed tułowiem, z jasnymi pazurkami
export function Feet({ palette, fill }: { palette: Palette; fill: string }) {
	return (
		<>
			<path
				d="M50 187C48 175 58 169 72 169C86 169 95 175 93 187C92 194 51 194 50 187ZM107 187C105 175 114 169 128 169C142 169 152 175 150 187C149 194 108 194 107 187Z"
				fill={fill}
				stroke={palette.outline}
				strokeWidth={4.5}
				strokeLinejoin="round"
			/>
			<path d={TOENAILS} fill={palette.belly} />
		</>
	)
}

export function Belly({ palette }: { palette: Palette }) {
	return (
		<ellipse
			cx={99}
			cy={150}
			rx={39}
			ry={29}
			fill={palette.belly}
			opacity={0.88}
		/>
	)
}

const CHEEKS = dot(62, 113, 8.5) + dot(138, 113, 8.5)
const CHEEKS_NARROW = dot(66, 113, 8.5) + dot(134, 113, 8.5)

// Rumieńce — pod oczami, przycięte tułowiem
export function Cheeks({ body }: { body: number }) {
	return (
		<path
			d={body === 4 ? CHEEKS_NARROW : CHEEKS}
			fill="#FF5C8A"
			opacity={0.38}
		/>
	)
}

const SPOTS =
	dot(60, 68, 8) +
	dot(78, 54, 4.5) +
	dot(141, 62, 9) +
	dot(124, 51, 4) +
	dot(155, 82, 4.5) +
	dot(47, 126, 8) +
	dot(56, 143, 4.5) +
	dot(154, 128, 9) +
	dot(145, 147, 5) +
	dot(60, 166, 6) +
	dot(141, 168, 5)

export function PatternLayer({
	variant,
	palette,
}: {
	variant: number
	palette: Palette
}) {
	if (variant === 1) {
		// kropki różnej wielkości, omijają twarz i brzuszek
		return <path d={SPOTS} fill={palette.accent} opacity={0.42} />
	}
	if (variant === 2) {
		// tygrysie paski: kliny z boków zwężające się ku środkowi + pasek na czole
		return (
			<path
				d="M20 62Q48 62 66 74Q44 76 20 78ZM20 104Q46 104 60 122Q40 120 20 122ZM20 142Q48 140 62 156Q42 158 20 160ZM180 62Q152 62 134 74Q156 76 180 78ZM180 104Q154 104 140 122Q160 120 180 122ZM180 142Q152 140 138 156Q158 158 180 160ZM92 30H108Q108 50 100 60Q92 50 92 30Z"
				fill={palette.accent}
				opacity={0.5}
			/>
		)
	}
	if (variant === 3) {
		// łatka na boku pyszczka: obejmuje prawe oko
		return (
			<path
				d="M98 88C95 70 108 58 124 60C142 57 153 70 152 86C155 104 143 117 126 115C110 117 100 106 98 88Z"
				fill={palette.belly}
				opacity={0.8}
			/>
		)
	}
	return null
}

const GALAXY_STARS =
	star4(62, 72, 6) +
	star4(145, 108, 7) +
	star4(128, 58, 4.5) +
	star4(52, 132, 4.5) +
	star4(146, 152, 5) +
	dot(82, 58, 1.8) +
	dot(108, 54, 1.5) +
	dot(150, 82, 1.8) +
	dot(48, 104, 1.8) +
	dot(62, 156, 1.6) +
	dot(156, 128, 1.5)

// Mgławica i gwiazdy — wspólne dla wszystkich galaktycznych
export function GalaxyStars() {
	return (
		<>
			<path
				d="M20 134C52 118 58 92 92 74C122 58 150 62 184 38V68C152 86 128 82 100 98C70 116 62 146 20 164Z"
				fill="#FF7BE5"
				opacity={0.2}
			/>
			<path d={GALAXY_STARS} fill="#FFF6CF" />
		</>
	)
}

// Oczy: lista [cx, cy, r] sklejona warstwami — białko, tęczówka, dolny blask,
// źrenica, refleksy — więc troje oczu kosztuje tyle węzłów co jedno.
const EYE_SETS: [number, number, number][][] = [
	[
		[78, 89, 16.5],
		[122, 89, 16.5],
	],
	[[100, 86, 25]],
	[
		[78, 89, 16],
		[122, 89, 16],
	],
	[
		[78, 88, 18],
		[122, 88, 18],
	],
	[
		[77, 94, 14],
		[123, 94, 14],
		[100, 69, 11],
	],
]

// warstwy `d` per wariant oczu
const EYE_ART = EYE_SETS.map((eyes, variant) => {
	const sparkly = variant === 3
	const layer = (f: (x: number, y: number, r: number) => string) =>
		eyes.map(([x, y, r]) => f(x, y, r)).join("")
	return {
		white: eyes.map(([x, y, r]) => dot(x, y, r)).join(""),
		iris: layer((x, y, r) => dot(x + r * 0.05, y + r * 0.08, r * 0.7)),
		glow: layer((x, y, r) => {
			const w = r * 0.56
			return `M${n(x + r * 0.05 - w)} ${n(y + r * 0.26)}a${n(w)} ${n(w)} 0 0 0 ${n(2 * w)} 0Z`
		}),
		pupil: layer((x, y, r) => dot(x + r * 0.05, y + r * 0.06, r * 0.42)),
		glint: layer((x, y, r) =>
			sparkly
				? dot(x - r * 0.22, y - r * 0.24, r * 0.29) +
					dot(x + r * 0.34, y + r * 0.32, r * 0.19) +
					dot(x - r * 0.24, y + r * 0.42, r * 0.1)
				: dot(x - r * 0.24, y - r * 0.28, r * 0.23) +
					dot(x + r * 0.34, y + r * 0.36, r * 0.11),
		),
	}
})

export function Eyes({
	variant,
	palette,
}: {
	variant: number
	palette: Palette
}) {
	const art = EYE_ART[variant] ?? (EYE_ART[0] as (typeof EYE_ART)[0])
	return (
		<>
			<path
				d={art.white}
				fill="#fff"
				stroke={palette.outline}
				strokeWidth={4}
			/>
			<path d={art.iris} fill={palette.iris} />
			<path d={art.glow} fill={palette.glow} />
			<path d={art.pupil} fill={INK} />
			<path d={art.glint} fill="#fff" />
		</>
	)
}

export function Mouth({
	variant,
	palette,
}: {
	variant: number
	palette: Palette
}) {
	const smile = (
		<path
			d="M79 119Q100 139 121 119"
			stroke={palette.outline}
			strokeWidth={5}
			strokeLinecap="round"
			fill="none"
		/>
	)
	switch (variant) {
		case 1:
			return (
				<>
					<path
						d="M77 117Q100 124 123 117C122 136 112 146 100 146C88 146 78 136 77 117Z"
						fill="#6B1F3F"
					/>
					<path
						d="M85 137C90 130 110 130 115 137C111 143 106 146 100 146C94 146 89 143 85 137Z"
						fill="#FF7A9E"
					/>
					<path
						d="M84 119Q100 123 116 119L115 126Q100 129 85 126Z"
						fill="#fff"
					/>
					<path
						d="M77 117Q100 124 123 117C122 136 112 146 100 146C88 146 78 136 77 117Z"
						fill="none"
						stroke={palette.outline}
						strokeWidth={4.5}
						strokeLinejoin="round"
					/>
				</>
			)
		case 2:
			return (
				<>
					<path
						d="M83 121L88 135L95 127ZM105 127L112 135L117 121Z"
						fill="#fff"
						stroke={palette.outline}
						strokeWidth={3}
						strokeLinejoin="round"
					/>
					{smile}
				</>
			)
		case 3:
			return (
				<>
					<path
						d="M96 127H114C117 142 112 148 105 148C98 148 94 142 96 127Z"
						fill="#FF7A9E"
						stroke={palette.outline}
						strokeWidth={3.5}
						strokeLinejoin="round"
					/>
					<path
						d="M105 131V139"
						stroke="#D9487A"
						strokeWidth={2.5}
						strokeLinecap="round"
					/>
					{smile}
				</>
			)
		default:
			return smile
	}
}

// para symetrycznych kształtów na głowie, osobno dla każdego tułowia
const onHeads = (d: string) =>
	ANCHORS.map(([, , , inset, drop]) => both(d, inset, drop))
const HORNS = onHeads("M57 74C50 52 47 34 57 17C64 31 78 40 84 62Z")
const HORN_RINGS = onHeads("M53 42Q62 42 69 36M53.5 53Q66 53 76 45")
const EARS = onHeads("M46 78C42 54 41 36 45 21C62 24 82 36 94 54Z")
const EARS_INNER = onHeads("M54 66C51 52 50 42 51.5 32C62 36 72 43 80 52Z")
// Rysowany ZA tułowiem: podstawa rogów i uszu chowa się w głowie, więc nic nie
// wisi w powietrzu na węższych kształtach.
export function Topper({
	variant,
	body,
	palette,
	fill,
}: {
	variant: number
	body: number
	palette: Palette
	fill: string
}) {
	const drop = anchors(body)[4]
	const ink = {
		stroke: palette.outline,
		strokeWidth: 4.5,
		strokeLinejoin: "round" as const,
		strokeLinecap: "round" as const,
	}
	switch (variant) {
		case 1:
			return (
				<>
					<path d={HORNS[body]} fill={palette.accent} {...ink} />
					<path
						d={HORN_RINGS[body]}
						fill="none"
						stroke={palette.belly}
						strokeWidth={3.5}
						strokeLinecap="round"
						opacity={0.75}
					/>
				</>
			)
		case 2:
			return (
				<>
					<path d={EARS[body]} fill={fill} {...ink} />
					<path d={EARS_INNER[body]} fill="#FF9FC2" />
				</>
			)
		case 3:
			return (
				<>
					<path
						d={`M100 ${52 + drop}Q104 34 96 22`}
						stroke={palette.outline}
						strokeWidth={5}
						fill="none"
						strokeLinecap="round"
					/>
					<circle
						cx={95}
						cy={15}
						r={10}
						fill={palette.accent}
						stroke={palette.outline}
						strokeWidth={4}
					/>
					<circle cx={92} cy={12} r={3} fill="#fff" opacity={0.8} />
				</>
			)
		case 4:
			return (
				<>
					<path
						d={`M100 ${52 + drop}Q99 36 102 28`}
						stroke="#216B45"
						strokeWidth={5}
						fill="none"
						strokeLinecap="round"
					/>
					<path
						d="M102 30C101 8 78 0 59 7C63 27 84 38 102 30Z"
						fill="#7FD99C"
						stroke="#216B45"
						strokeWidth={4}
						strokeLinejoin="round"
					/>
					<path
						d="M70 13Q87 15 96 25"
						stroke="#216B45"
						strokeWidth={2.5}
						strokeLinecap="round"
						fill="none"
						opacity={0.6}
					/>
				</>
			)
		default:
			return null
	}
}

const WINGS = both(
	"M62 118C48 122 34 121 25 113C14 113 9 107 7 98C14 96 17 92 17 88C7 82 3 66 8 48C28 52 50 68 64 92Z",
)
const WING_VEINS = both(
	"M56 102C42 86 28 70 15 57M56 104C44 97 32 94 20 94M56 107C46 107 38 107 31 110",
)

export function Wings({ palette, fill }: { palette: Palette; fill: string }) {
	return (
		<>
			<path
				d={WINGS}
				fill={fill}
				stroke={palette.outline}
				strokeWidth={4.5}
				strokeLinejoin="round"
			/>
			<path
				d={WING_VEINS}
				fill="none"
				stroke={palette.accent}
				strokeWidth={2.5}
				strokeLinecap="round"
				opacity={0.7}
			/>
		</>
	)
}

// miejsca drobinek wokół potworka: [x, y, r]
const AURA_SPOTS: [number, number, number][] = [
	[24, 48, 9],
	[177, 56, 10],
	[12, 92, 5],
	[190, 100, 5],
	[16, 164, 7],
	[184, 168, 8],
	[42, 20, 5],
	[159, 22, 5],
]
export const aroundAura = (
	shape: (x: number, y: number, r: number) => string,
) => AURA_SPOTS.map(([x, y, r]) => shape(x, y, r)).join("")
const STARS = aroundAura(star4)

// Poświata rozpływa się do zera (gradient `glow` w MonsterSvg) — bez dysku z
// twardą krawędzią. Pulsuje tylko tam, gdzie potworek w ogóle się rusza.
export function Aura({
	palette,
	fill,
	animate,
	sparks = STARS,
}: {
	sparks?: string
	palette: Palette
	fill: string
	animate: boolean
}) {
	return (
		<>
			<circle
				cx={100}
				cy={106}
				r={94}
				fill={fill}
				className={animate ? "monster-aura" : undefined}
			/>
			<path d={sparks} fill={palette.accent} />
		</>
	)
}
