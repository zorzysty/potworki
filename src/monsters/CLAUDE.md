# CLAUDE.md — src/monsters/

## Purpose

Deterministyczny katalog 92 potworków (DNA, rzadkości, imiona) i ich rendering SVG; świat/regiony i lore.

## Ownership

- `catalog.ts` — `GLOBAL_SEED`, PRNG (mulberry32), `rollDna`, rzadkość po id, unikalność DNA
- `names.ts` — generator polskich imion z sylab
- `parts.tsx` / `MonsterSvg.tsx` — palety, części SVG i kompozycja warstw
- `legends.tsx` — rody legendarnych: kolory, korona, drobinki aury
- `secret.tsx` — ręcznie narysowany tajny potworek (`SECRET_MONSTER` w `catalog.ts`)
- `world.ts` — `REGIONS` (region per etap), pochodzenie potworków (`regionOf`/`originOf`, most i dolina dla trybów ekskluzywnych)
- Nomenklatura: „Strażnik"/`guardian` = wyłącznie potworek krainy (`Region.guardianId`, zaproszenia na rundę-wizytę); „Dzielniki" = legendarne tylko-tryb-par z Mostu (`BRIDGE_DIVIDER_IDS` = `PAIRS_ONLY_IDS`) i sama zabawa, której uczą (tryb `pairs`) — jedna nazwa, jedna mechanika. Tylko-dzielenie (72–75) pochodzą z Wyspy Ilorazów (`ISLAND_ORIGIN`), tylko-luka z Doliny Zagadek (`VALLEY_ORIGIN`), tylko-porównywanie (84–87) z Sadu Łakomczuchów (`ORCHARD_ORIGIN`), tylko-memory (88–91) z Zakątka Pamięci (`NOOK_ORIGIN`); na mapie stoi tylko Most (decyzja maintainera: kolejne tryby bez własnych miejsc na mapie).
- `lore.ts` — `loreFor(id)`: deterministyczny opis z DNA

## Local Contracts

- **ZAMROŻONE PO WYDANIU** (gra jest na urządzeniu dziecka, zapisujemy tylko `monsterId`): `GLOBAL_SEED`, implementacja `mulberry32`, `SALT_STRIDE`, liczba i kolejność wywołań `rand()` w `rollDna` i `generateName`, stratyfikacja palet po id, mapowanie id→rzadkość istniejących id. Każda zmiana w tym zakresie podmienia kolekcję dziecka. Nowe potworki wyłącznie nowymi id powyżej dotychczasowego maksimum, bez wpływu na wyniki istniejących.
- Aktualnie `MONSTER_COUNT = 92`; id 72–75 to legendary **tylko-dzielenie**, 76–79 **tylko-luka**, 80–83 **tylko-Dzielniki** (tryb `pairs`), 84–87 **tylko-porównywanie** (tryb `feed`), 88–91 **tylko-memory** (tryb `memory`); pulę losowania per tryb daje `idsByRarityForMode` (blok ekskluzywny widoczny tylko dla swojego trybu).
- **Tajny potworek** (`SECRET_MONSTER_ID`, id persystowane = zamrożone) to nagroda za komplet i żyje celowo POZA `MONSTERS`/`MONSTER_COUNT`: niewidoczny w Kolekcji do zdobycia, nieobecny w pulach losowania i celach osiągnięć. Potworka po id czytaj przez `monsterById`, nigdy `MONSTERS[id]` w kodzie, do którego trafia posiadany potworek. Wygląd wg zdjęcia zabawki dziecka (decyzja maintainera), nie z DNA.
- Rendering wolno ulepszać tylko tak, by ten sam `Dna` dawał rozpoznawalnie tego samego potworka (tułów, kolor, liczba oczu, buzia, ozdoba, wzór).
- Budżet wydajności artu (kolekcja montuje wszystkie potworki naraz): zero filtrów, masek i rozmyć; kształty o wspólnym wypełnieniu to JEDNA ścieżka, liczona raz jako stała modułu, nigdy w renderze; `animate={false}` = żadnej animacji, także aury; `clipPath` tylko, gdy wzór wychodzi poza tułów.
- Paleta 6 (galaktyczna) wyłącznie epic, 7 (tęczowa) wyłącznie legendary; legendary = korona + aura; zza korony widać tylko rogi i uszy, czułek i listek się chowają.
- Legendarne wyglądają wg **rodu** (`legends.tsx`), a ród wynika z pochodzenia (`originOf`), nie z DNA — w DNA mają wspólną paletę i koronę, więc bez rodów zlewały się w jedno (decyzja maintainera). Każdy legendarny musi mieć własny gradient tułowia. Nowe pochodzenie = wpis w `CLANS` i w `CLAN` w `lore.ts` (pilnuje typ `Clan`).
- `world.ts`/`lore.ts` są **czysto prezentacyjne**: zero pól `SaveState`, zero wpływu na zamrożoną sygnaturę — edytowalne swobodnie. `lore.ts` opisuje wyłącznie to, co faktycznie renderuje `MonsterSvg` (legendarne: korona rodu i tylko widoczne rogi/uszy); banki słów muszą pokrywać pełny zakres pola DNA.

## Work Guidance

Nowe części SVG: viewBox 200×200, twarz w okolicy (100, 88–130), kontur `palette.outline` ~4–5 px, strokeLinejoin round, światło z lewej góry (gradient `skin`, jego ostry próg to sierp cienia). Rogi/uszy rysowane ZA tułowiem, a punkty zaczepienia per kształt trzyma `ANCHORS` w `parts.tsx` — nowy tułów = nowy wpis. Klasy animacji (`monster-bob` itd.) w `src/styles.css`.

## Verification

- `bun test src/monsters` + galeria `?debug` (92 sztuk, identyczne po hard-refresh).
- **Zamrożona sygnatura katalogu** w `catalog.test.ts` (literał `id:imię:DNA` wszystkich potworków): zmiana czegokolwiek z listy zamrożonej powala ten test — to jest cel. Dokładając potworki: odczytaj faktyczną sygnaturę z błędu testu i zdiffuj mechanicznie (nie na oko) — wszystkie dotychczasowe wpisy muszą zostać bit-w-bit.
