import { type CSSProperties, type ReactNode, useId } from "react"
import type { CosmeticId } from "../game/cosmetics"
import { equippedFor } from "../game/cosmetics"
import { useGame } from "../store/store"
import { SCENES } from "./BackgroundArt"

// Art przedmiotów ze Sklepiku (wiersze sklepu, garderoba) oraz nakładka
// EquippedOverlay — założone rzeczy renderowane NAD potworkiem przez slot
// `overlay` w MonsterStage. Kosmetyka to wyłącznie rodzeństwo-nakładki:
// MonsterSvg/DNA pozostają zamrożone i nietknięte (kontrakt warstwy
// opiekuńczej), a nakładka kosmetyczna KOMPONUJE się z nakładkami reakcji
// (serca/💤/znacznik przyjaciela) — nigdy ich nie wypiera.

const OUTLINE = "#5f45c4"

// Emoji w <text> skaluje się z viewBoxem tak samo jak wektory — kapelusz
// rośnie i maleje razem z potworkiem bez żadnych przeliczeń.
function EmojiGlyph({ e }: { e: string }) {
	return (
		<text x={24} y={39} textAnchor="middle" fontSize={36}>
			{e}
		</text>
	)
}

// Miniatura ramki karty (slot "frame", plan 014): pusta ramka w kolorze
// krawędzi + maleńkie emoji rogów — zapowiada oprawę modala, nie kapelusz.
function FrameGlyph({ color, e }: { color: string; e?: string }) {
	return (
		<g>
			<rect
				x={7}
				y={7}
				width={34}
				height={34}
				rx={9}
				fill="#fff"
				stroke={color}
				strokeWidth={6}
			/>
			{e && (
				<>
					<text x={11} y={16} textAnchor="middle" fontSize={11}>
						{e}
					</text>
					<text x={37} y={16} textAnchor="middle" fontSize={11}>
						{e}
					</text>
				</>
			)}
		</g>
	)
}

// Bańka mydlana (wektor: emoji 🫧 brakuje na starszych telefonach).
function BubbleShape({ cx, cy, r }: { cx: number; cy: number; r: number }) {
	return (
		<g>
			<circle
				cx={cx}
				cy={cy}
				r={r}
				fill="#bae6fd"
				fillOpacity={0.55}
				stroke="#38bdf8"
				strokeWidth={1.4}
			/>
			<path
				d={`M${cx - r * 0.6} ${cy - r * 0.05} A${r * 0.6} ${r * 0.6} 0 0 1 ${cx - r * 0.05} ${cy - r * 0.6}`}
				fill="none"
				stroke="#fff"
				strokeWidth={r * 0.22}
				strokeLinecap="round"
			/>
		</g>
	)
}

// Jeden glif = jedna scenka 48×48. Wektory tam, gdzie emoji nie istnieje
// (czapka z pomponem, wianek, kapelusz czarodzieja, korona lodowa…).
function Glyph({ id }: { id: CosmeticId }) {
	if (SCENES[id]) return <BackgroundGlyph id={id} />
	switch (id) {
		case "czapka-z-pomponem":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6}>
					<circle cx={24} cy={11} r={5.5} fill="#fff7ed" />
					<path d="M9 36 a15 15 0 0 1 30 0 Z" fill="#ff5e8a" />
					<rect x={8} y={34} width={32} height={8} rx={4} fill="#fff1f2" />
				</g>
			)
		case "kokarda":
			return <EmojiGlyph e="🎀" />
		case "kapelusz-slomkowy":
			return <EmojiGlyph e="👒" />
		case "czapka-urodzinowa":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6}>
					<path d="M24 8 L37 42 H11 Z" fill="#8b6cf5" />
					<g fill="#ffd95e" stroke="none">
						<circle cx={24} cy={20} r={2.2} />
						<circle cx={20} cy={30} r={2.2} />
						<circle cx={29} cy={34} r={2.2} />
					</g>
					<circle cx={24} cy={7} r={4} fill="#ffd95e" />
				</g>
			)
		case "melonik":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6}>
					<path d="M12 32 a12 13 0 0 1 24 0 Z" fill="#7c5cf0" />
					<rect
						x={13}
						y={27}
						width={22}
						height={4.5}
						fill="#ffd95e"
						stroke="none"
					/>
					<rect x={6} y={31} width={36} height={6} rx={3} fill="#5f45c4" />
				</g>
			)
		case "wianek": {
			const flowers = [
				{ x: 8, y: 27, c: "#ff5e8a" },
				{ x: 16, y: 34, c: "#ffd95e" },
				{ x: 25, y: 36, c: "#8b6cf5" },
				{ x: 34, y: 32, c: "#ff5e8a" },
				{ x: 40, y: 25, c: "#ffd95e" },
			]
			return (
				<g>
					<ellipse
						cx={24}
						cy={28}
						rx={17}
						ry={8}
						fill="none"
						stroke="#3f9e5f"
						strokeWidth={4}
					/>
					{flowers.map((f) => (
						<g key={`${f.x}-${f.y}`}>
							<circle
								cx={f.x}
								cy={f.y}
								r={4}
								fill={f.c}
								stroke={OUTLINE}
								strokeWidth={1}
							/>
							<circle cx={f.x} cy={f.y} r={1.6} fill="#fff7ed" />
						</g>
					))}
				</g>
			)
		}
		case "kapelusz-czarodzieja":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6}>
					<path d="M24 4 L36 36 H12 Z" fill="#8b6cf5" />
					<path
						d="M14.3 30 h19.4 l1.5 4 h-22.4 Z"
						fill="#ffd95e"
						strokeWidth={1.2}
					/>
					<ellipse cx={24} cy={38} rx={17} ry={5.5} fill="#7c5cf0" />
					<g fill="#fff7ed" stroke="none">
						<circle cx={24} cy={16} r={1.7} />
						<circle cx={28} cy={25} r={1.4} />
					</g>
				</g>
			)
		case "korona-lodowa":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round">
					<path
						d="M10 40 V18 L17 27 L24 12 L31 27 L38 18 V40 Z"
						fill="#bae6fd"
					/>
					<g fill="#38bdf8" stroke="none">
						<circle cx={10} cy={17} r={2.4} />
						<circle cx={24} cy={11} r={2.6} />
						<circle cx={38} cy={17} r={2.4} />
					</g>
					<circle cx={24} cy={33} r={2.6} fill="#7dd3fc" strokeWidth={1.2} />
				</g>
			)
		case "kocie-uszy":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round">
					<path d="M8 36 L8 11 Q18 14 23 27 Z" fill="#ffb648" />
					<path d="M40 36 L40 11 Q30 14 25 27 Z" fill="#ffb648" />
					<path
						d="M11 30 L11 17 Q16 19 19 27 Z M37 30 L37 17 Q32 19 29 27 Z"
						fill="#ff9ec0"
						stroke="none"
					/>
					<path
						d="M7 41 Q24 23 41 41"
						fill="none"
						strokeWidth={6}
						strokeLinecap="round"
					/>
					<path
						d="M7 41 Q24 23 41 41"
						fill="none"
						stroke="#8b6cf5"
						strokeWidth={3}
						strokeLinecap="round"
					/>
				</g>
			)
		case "czapka-kucharza":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round">
					<path
						d="M12 32 C3 30 3 17 13 17 C14 7 26 5 30 11 C39 8 45 17 41 24 C41 29 38 31 36 32 V41 H12 Z"
						fill="#ffffff"
					/>
					<path
						d="M19 30 V23 M24 30 V21 M30 30 V23"
						fill="none"
						stroke="#cfc6ec"
						strokeLinecap="round"
					/>
					<path d="M12 33 H36 V41 Q24 44 12 41 Z" fill="#ffe3ec" />
				</g>
			)
		case "czapka-ze-smiglem":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round">
					<path d="M9 38 a15 17 0 0 1 30 0 Z" fill="#ff5e8a" />
					<path d="M17 38 Q17 24 24 21 Q31 24 31 38 Z" fill="#ffd95e" />
					<path d="M4 38 H40 Q42 43 36 43 H9 Q4 43 4 38 Z" fill="#38bdf8" />
					<path d="M24 21 V11" strokeWidth={2.4} strokeLinecap="round" />
					<ellipse cx={14} cy={10} rx={10} ry={3.6} fill="#4ade80" />
					<ellipse cx={34} cy={10} rx={10} ry={3.6} fill="#38bdf8" />
					<circle cx={24} cy={10} r={3} fill="#ffd95e" />
				</g>
			)
		case "kapelusz-pirata":
			return (
				<g stroke="#1f1a44" strokeWidth={1.6} strokeLinejoin="round">
					<path
						d="M4 36 Q3 24 12 22 Q15 8 24 8 Q33 8 36 22 Q45 24 44 36 Q24 28 4 36 Z"
						fill="#3b3470"
					/>
					<path
						d="M4 36 Q3 26 11 23 Q24 17 37 23 Q45 26 44 36 Q24 28 4 36 Z"
						fill="#4c4390"
					/>
					<path
						d="M6 33 Q6 27 12 25 Q24 20 36 25 Q42 27 42 33"
						fill="none"
						stroke="#ffd95e"
						strokeWidth={2}
						strokeLinecap="round"
					/>
					{/* wesoła czaszka */}
					<g stroke="none">
						<circle cx={24} cy={16} r={4.8} fill="#fff7ed" />
						<rect
							x={21.4}
							y={18}
							width={5.2}
							height={4}
							rx={1.2}
							fill="#fff7ed"
						/>
						<circle cx={22.2} cy={16} r={1.2} fill="#1f1a44" />
						<circle cx={25.8} cy={16} r={1.2} fill="#1f1a44" />
					</g>
				</g>
			)
		case "helm-wikinga":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round">
					<path d="M12 32 Q2 28 3 12 Q9 21 16 23 Z" fill="#fff3d6" />
					<path d="M36 32 Q46 28 45 12 Q39 21 32 23 Z" fill="#fff3d6" />
					<path d="M10 39 V32 a14 16 0 0 1 28 0 V39 Z" fill="#b9c3de" />
					<path d="M21.5 17 h5 V34 h-5 Z" fill="#ffd95e" />
					<rect x={8} y={33} width={32} height={7} rx={3} fill="#ffb648" />
					<g fill="#fff7ed" stroke="none">
						<circle cx={14} cy={36.5} r={1.5} />
						<circle cx={24} cy={36.5} r={1.5} />
						<circle cx={34} cy={36.5} r={1.5} />
					</g>
				</g>
			)
		case "rog-jednorozca":
			return (
				<g stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round">
					<path d="M24 2 L31 37 H17 Z" fill="#ffe08a" />
					<path
						d="M22 13 L26.6 16 M20.4 21 L28.2 25 M18.7 29 L29.8 33.5"
						fill="none"
						stroke="#ff8fc0"
						strokeWidth={2.4}
						strokeLinecap="round"
					/>
					{[
						{ x: 11, c: "#8b6cf5" },
						{ x: 37, c: "#38bdf8" },
						{ x: 24, c: "#ff5e8a" },
					].map((f) => (
						<g key={f.x} transform={`translate(${f.x} 38)`}>
							{[0, 72, 144, 216, 288].map((a) => (
								<circle
									key={a}
									cy={-4}
									r={3.4}
									fill={f.c}
									strokeWidth={1}
									transform={`rotate(${a})`}
								/>
							))}
							<circle r={2.6} fill="#fff7ed" stroke="none" />
						</g>
					))}
				</g>
			)
		case "aura-baniek":
			return (
				<g>
					<BubbleShape cx={18} cy={28} r={12} />
					<BubbleShape cx={35} cy={16} r={8} />
					<BubbleShape cx={36} cy={36} r={5} />
				</g>
			)
		case "aura-nutek":
			return <EmojiGlyph e="🎵" />
		case "aura-plomykow":
			return <EmojiGlyph e="🔥" />
		case "rama-lesna":
			return <FrameGlyph color="#10b981" e="🍀" />
		case "rama-cukierkowa":
			return (
				<g>
					<FrameGlyph color="#ffffff" />
					<rect
						x={7}
						y={7}
						width={34}
						height={34}
						rx={9}
						fill="none"
						stroke="#f43f5e"
						strokeWidth={6}
						strokeDasharray="6 6"
					/>
				</g>
			)
		case "rama-kwiatki":
			return <FrameGlyph color="#fda4af" e="🌸" />
		case "rama-serduszka":
			return <FrameGlyph color="#f472b6" e="💖" />
		case "rama-zlota":
			return <FrameGlyph color="#fbbf24" e="✦" />
		case "rama-gwiezdna":
			return <FrameGlyph color="#818cf8" e="✨" />
		case "rama-teczowa":
			return (
				<g>
					<defs>
						<linearGradient id="rama-teczowa-grad" x1="0" y1="0" x2="1" y2="1">
							<stop offset="0%" stopColor="#f87171" />
							<stop offset="30%" stopColor="#fbbf24" />
							<stop offset="55%" stopColor="#4ade80" />
							<stop offset="80%" stopColor="#38bdf8" />
							<stop offset="100%" stopColor="#a78bfa" />
						</linearGradient>
					</defs>
					<rect
						x={7}
						y={7}
						width={34}
						height={34}
						rx={9}
						fill="#fff"
						stroke="url(#rama-teczowa-grad)"
						strokeWidth={6}
					/>
				</g>
			)
		case "aura-serduszek":
			return <EmojiGlyph e="💕" />
		case "aura-gwiazdek":
			return <EmojiGlyph e="⭐" />
		case "aura-teczy":
			return <EmojiGlyph e="🌈" />
		default:
			return <EmojiGlyph e="🎩" />
	}
}

// Tła (slot "background"): wektorowe scenki w BackgroundArt.tsx (SCENES).
// Miniatura = ta sama scena przycięta do zaokrąglonego kafla.
function BackgroundGlyph({ id }: { id: CosmeticId }) {
	const uid = useId()
	const Scene = SCENES[id]
	if (!Scene) return null
	return (
		<g clipPath={`url(#${uid}-clip)`}>
			{/* clip na <g>, nie na wewnętrznym <svg> — tam liczyłby się w jego
			    układzie 200×200 i miniatura zbiegłaby się do rogu */}
			<clipPath id={`${uid}-clip`}>
				<rect x={4} y={4} width={40} height={40} rx={10} />
			</clipPath>
			<svg
				x={4}
				y={4}
				width={40}
				height={40}
				viewBox="0 0 200 200"
				preserveAspectRatio="xMidYMid slice"
			>
				<Scene animate={false} uid={uid} />
			</svg>
		</g>
	)
}

// Pełna scenka ZA potworkiem (warstwa kontenera callera): `slice`
// wypełnia kontener dowolnych proporcji, potworek zostaje bohaterem.
function BackgroundScene({
	id,
	animate,
	className,
}: {
	id: CosmeticId
	animate: boolean
	className: string
}) {
	const uid = useId()
	const Scene = SCENES[id]
	if (!Scene) return null
	return (
		<div className={`absolute inset-0 overflow-hidden ${className}`}>
			<svg
				className="block h-full w-full"
				viewBox="0 0 200 200"
				preserveAspectRatio="xMidYMid slice"
				aria-hidden="true"
			>
				<Scene animate={animate} uid={uid} />
			</svg>
		</div>
	)
}

// Założone tło potworka — absolutna warstwa kontenera callera. Brak → null.
// animate=false na statycznych kaflach listy (wzór EquippedOverlay); `className`
// nadpisuje kształt (kafel listy wypełnia tłem cały kafel, nie okno z artem).
export function EquippedBackground({
	monsterId,
	animate = true,
	className = "rounded-[28%]",
}: {
	monsterId: number
	animate?: boolean
	className?: string
}) {
	const cosmetics = useGame((s) => s.cosmetics)
	const id = equippedFor(cosmetics, monsterId).background
	return id && SCENES[id] ? (
		<BackgroundScene id={id} animate={animate} className={className} />
	) : null
}

// Miniatura przedmiotu: wiersze sklepiku, chipy garderoby. `size` px lub CSS
// (np. "100%" — EquippedOverlay skaluje kapelusz procentem szerokości sceny).
export function CosmeticArt({
	id,
	size = 40,
}: {
	id: CosmeticId
	size?: number | string
}) {
	return (
		<svg
			viewBox="0 0 48 48"
			style={{
				width: typeof size === "number" ? `${size}px` : size,
				height: typeof size === "number" ? `${size}px` : size,
				display: "block",
			}}
			aria-hidden="true"
		>
			<Glyph id={id} />
		</svg>
	)
}

const bubble = (px: number) => (
	<svg viewBox="0 0 24 24" width={px} height={px} aria-hidden="true">
		<BubbleShape cx={12} cy={12} r={10} />
	</svg>
)
// Aury „poświata + trzy drobinki" (tęcza ma własny, pierścieniowy wygląd).
const AURAS: Partial<
	Record<
		CosmeticId,
		{ glow: string; bits: ReactNode[]; cls: "anim-float" | "anim-sparkle" }
	>
> = {
	"aura-serduszek": {
		glow: "rgba(244,114,182,0.30)",
		bits: ["💗", "💕", "💗"],
		cls: "anim-float",
	},
	"aura-gwiazdek": {
		glow: "rgba(251,191,36,0.30)",
		bits: ["⭐", "✨", "⭐"],
		cls: "anim-sparkle",
	},
	"aura-baniek": {
		glow: "rgba(56,189,248,0.28)",
		bits: [bubble(20), bubble(15), bubble(12)],
		cls: "anim-float",
	},
	"aura-nutek": {
		glow: "rgba(139,108,245,0.28)",
		bits: ["🎵", "🎶", "🎵"],
		cls: "anim-float",
	},
	"aura-plomykow": {
		glow: "rgba(251,113,43,0.38)",
		bits: ["🔥", "🔥", "✨"],
		cls: "anim-sparkle",
	},
}

// Aura: miękka poświata + drobinki wokół potworka (transform/opacity only,
// niska nieprzezroczystość — potworek zostaje bohaterem).
function AuraFx({ id, animate }: { id: CosmeticId; animate: boolean }) {
	if (id === "aura-teczy") {
		return (
			<>
				<div
					className="absolute rounded-full opacity-40 blur-[3px]"
					style={{
						inset: "4%",
						background:
							"conic-gradient(#f87171, #fbbf24, #4ade80, #38bdf8, #a78bfa, #f472b6, #f87171)",
						WebkitMask:
							"radial-gradient(closest-side, transparent 60%, #000 66%)",
						mask: "radial-gradient(closest-side, transparent 60%, #000 66%)",
					}}
				/>
				<span
					className={`absolute left-[-6%] top-[6%] text-base ${animate ? "anim-float" : ""}`}
				>
					🌈
				</span>
				<span
					className={`absolute right-[-4%] bottom-[10%] text-sm ${animate ? "anim-sparkle" : ""}`}
					style={{ animationDelay: "0.6s" }}
				>
					✨
				</span>
			</>
		)
	}
	const fx = AURAS[id]
	if (!fx) return null
	const spots: CSSProperties[] = [
		{ left: "-6%", top: "16%" },
		{ right: "-8%", top: "36%", animationDelay: "0.5s" },
		{ left: "6%", bottom: "0%", animationDelay: "1s" },
	]
	return (
		<>
			<div
				className="absolute rounded-full"
				style={{
					inset: "8%",
					background: `radial-gradient(circle, ${fx.glow}, transparent 70%)`,
				}}
			/>
			{spots.map((style, i) => (
				<span
					key={`${id}-${i}`}
					className={`${animate ? fx.cls : ""} absolute text-base`}
					style={style}
				>
					{fx.bits[i]}
				</span>
			))}
		</>
	)
}

// Założone rzeczy potworka (kapelusz na głowie + aura wokół). Renderuje ją
// WYŁĄCZNIE MonsterStage (caller podaje tylko nakładkę reakcji przez `overlay`).
// Brak wpisów → null (zero DOM).
// Ramka (slot "frame") celowo NIE tutaj: renderuje ją kontener karty
// kolekcjonerskiej w CollectionScreen (cardClasses), nie nakładka na potworku.
export function EquippedOverlay({
	monsterId,
	animate = true,
}: {
	monsterId: number
	// true (domyślnie): kapelusz podskakuje w rytm .monster-bob potworka,
	// a drobinki aury pływają/iskrzą; false = w pełni statyczny strój (kafle
	// listy kolekcji); "outer" = podskok robi wrapper HTML nad Stage (Wioska),
	// więc kapelusz stoi (jedzie z wrapperem), ale aura dalej żyje
	animate?: boolean | "outer"
}) {
	const cosmetics = useGame((s) => s.cosmetics)
	const eq = equippedFor(cosmetics, monsterId)
	if (!eq.hat && !eq.aura) return null
	return (
		<>
			{eq.aura && <AuraFx id={eq.aura} animate={animate !== false} />}
			{eq.hat && (
				<div
					className={`absolute left-1/2 ${animate === true ? "anim-hat-bob" : ""}`}
					style={{
						top: "-6%",
						width: "44%",
						transform: "translateX(-50%) rotate(-6deg)",
					}}
				>
					<CosmeticArt id={eq.hat} size="100%" />
				</div>
			)}
		</>
	)
}
