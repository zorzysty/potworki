import type { Options } from "canvas-confetti"

// Biblioteka ładuje się przy pierwszym użyciu (App dociąga ją w idle razem
// z ekranami); confetti to ozdoba — brak pliku niczego nie psuje.
export const confetti = (options: Options) =>
	void import("canvas-confetti").then((m) => m.default(options)).catch(() => {})
