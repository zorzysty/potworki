import { expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { COSMETICS } from "../game/cosmetics"
import { SCENES } from "./BackgroundArt"
import { CosmeticArt } from "./CosmeticArt"

// Nowy wpis w katalogu bez rysunku renderowałby po cichu zastępczy cylinder.
test.each(
	COSMETICS.map((c) => [c.id, c.slot]),
)("%s ma własny rysunek", (id, slot) => {
	expect(renderToStaticMarkup(<CosmeticArt id={id} />)).not.toContain("🎩")
	if (slot === "background") expect(SCENES[id]).toBeDefined()
})
