import { useEffect, useRef, useState } from "react"
import type { Scene } from "./layout"
import { VillageMonster } from "./VillageMonster"
import { type Box, gather, roam, type Spot, scatter, walkMs } from "./wander"

// Zawołanie stada w punkt sceny (tap w łąkę, nowa budowla). `n` rośnie z
// każdym zawołaniem — ten sam punkt stuknięty dwa razy woła dwa razy.
export interface HerdCall extends Spot {
	n: number
}

interface Move extends Spot {
	ms: number
	cheer: number // nonce radości po dojściu (0 = jeszcze nigdy)
}

const STEP_MS = 1000
const STROLL_PX_S = 26
const RUN_PX_S = 170

const reducedMotion = () =>
	window.matchMedia("(prefers-reduced-motion: reduce)").matches

// Stado wędrowców. Trzyma własny stan, żeby krok potworka nie renderował
// całego ekranu wioski (kilkadziesiąt drzew SVG). Co sekundę część wolnych
// potworków dostaje nowy cel spaceru z dala od pozostałych; nocą część śpi.
export function Herd({
	ids,
	scene,
	size,
	blocked,
	residents,
	companionId,
	night,
	call,
}: {
	ids: readonly number[]
	scene: Scene
	size: number
	blocked: readonly Box[]
	residents: readonly Spot[]
	companionId: number | null
	night: boolean
	call: HerdCall | null
}) {
	const place = (known: Record<number, Move>): Record<number, Move> => {
		const spots = scatter(ids, known, Math.random, scene, blocked, residents)
		return Object.fromEntries(
			ids.map((id) => [
				id,
				known[id] ?? { ...(spots[id] as Spot), ms: 0, cheer: 0 },
			]),
		)
	}
	const [moves, setMoves] = useState(() => place({}))
	// nowi w wiosce (więcej domków, powrót z wyprawy) dostają miejsce od razu
	if (ids.some((id) => !moves[id])) setMoves(place(moves))

	const isAsleep = (id: number) =>
		night && id !== companionId && ids.indexOf(id) % 2 === 1

	// świeże wartości dla timera i zawołań — bez restartowania interwału
	const live = useRef({ moves, ids, scene, blocked, residents, isAsleep })
	live.current = { moves, ids, scene, blocked, residents, isAsleep }
	const busyUntil = useRef<Record<number, number>>({})

	useEffect(() => {
		if (reducedMotion()) return
		const t = setInterval(() => {
			const { moves, ids, scene, blocked, residents, isAsleep } = live.current
			const now = performance.now()
			const free = ids.filter(
				(id) =>
					moves[id] && !isAsleep(id) && (busyUntil.current[id] ?? 0) < now,
			)
			const next = { ...moves }
			for (let i = Math.ceil(ids.length / 8); i > 0 && free.length > 0; i--) {
				const [id] = free.splice(Math.floor(Math.random() * free.length), 1)
				const from = id === undefined ? undefined : next[id]
				if (id === undefined || !from) break
				const taken = [
					...residents,
					...ids.flatMap((o) => (o !== id && next[o] ? [next[o]] : [])),
				]
				const to = roam(Math.random, scene, blocked, taken, from)
				const ms = walkMs(from, to, scene, STROLL_PX_S)
				next[id] = { ...to, ms, cheer: from.cheer }
				busyUntil.current[id] = now + ms + 1500
			}
			setMoves(next)
		}, STEP_MS)
		return () => clearInterval(t)
	}, [])

	useEffect(() => {
		if (!call) return
		const { moves, ids, scene, blocked } = live.current
		const still = reducedMotion()
		const next = { ...moves }
		const coming = gather(moves, ids, call, scene, size, blocked)
		for (const key of Object.keys(coming)) {
			const id = Number(key)
			const from = next[id]
			const to = coming[id]
			if (!from || !to) continue
			// ograniczony ruch: nikt nie biegnie, najbliżsi cieszą się na miejscu
			const ms = still ? 0 : walkMs(from, to, scene, RUN_PX_S)
			next[id] = { ...(still ? from : to), ms, cheer: call.n }
			busyUntil.current[id] = performance.now() + ms + 3500
		}
		setMoves(next)
	}, [call, size])

	return ids.map((id) => {
		const m = moves[id]
		if (!m) return null
		return (
			<VillageMonster
				key={id}
				id={id}
				x={m.x}
				y={m.y}
				walkMs={m.ms}
				scene={scene}
				size={size}
				asleep={isAsleep(id)}
				isCompanion={id === companionId}
				cheerNonce={m.cheer}
				cheerDelayMs={m.ms}
			/>
		)
	})
}
