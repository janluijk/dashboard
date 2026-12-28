# Dashboard: wat het over Jan bijhoudt

Voor Melissa en haar werkers. Stand: 2026-12-28. Repo: `~/programming/dashboard`.

## Wat het is

Jans persoonlijke "hub": één Next.js-app op Vercel met een paar kleine projecten. Bijna alles draait om zijn **marathontraining**. Daarnaast is er één niet-sportproject (album van de week met vrienden). Het meeste staat als constanten in de code; de echte runs komen live uit intervals.icu.

| Pagina | Wat | Bron |
|---|---|---|
| `/` (home) | Vandaag: training, volgende maaltijd, water, aandachtspunt, de week, afvinklijst van geplande workouts | `src/app/page.tsx`, `TodayZen.tsx`, `WorkoutChecks.tsx` |
| `/trainingsplan` | Het 15-wekenblok naar de marathon naast wat hij echt liep: volume, eten, slaap & herstel, kracht, tempo's, sleutelsessies | `src/lib/trainingsplan/*` |
| `/hardlopen` | Zijn "notitieboek": opvattingen (claims) over sneller worden, met status en eigen ervaring | `content/hardlopen.md` |
| `/stafkaart` | Tabel van één run (rondes of km-splits met tijd, tempo, eind-hartslag) als plaatje voor Strava | `src/lib/stafkaart/*` |
| `/album` | Album van de week met vijf vrienden, Discord-bot, cijfers | Postgres schema `aotw` |
| `/todo` | To-do met dagplanning: eigen repo en Vercel-project (zone), de hub stuurt `/todo/*` door | `src/lib/zones.ts`, env `TODO_ZONE_URL` |
| `/ide` | Kijkt vanuit de browser of de IDE op de pc bereikbaar is (Tailscale) en opent hem; anders "pc staat uit" | `src/app/ide/*`, env `IDE_URL` |

### Hub met zones (sinds 2026-12-21)
- De hub is de centrale site. Nieuwe pagina's krijgen een eigen repo en Vercel-project met `basePath` = het pad; `ZONES` in `src/lib/zones.ts` zet de rewrites. Eerste zone: `/todo` (repo `todo`).
- Eén login: de Strava-sessie van de hub (cookie `dashboard_session`) gaat mee naar elke zone; de zone controleert de JWT met dezelfde `SESSION_SECRET` en `ALLOWED_STRAVA_ATHLETE_IDS`. Hoe: `docs/zones.md`.
- Na het zetten of wijzigen van een `*_ZONE_URL` moet de hub opnieuw deployen.
- `/todo` is live (2026-12-21): `TODO_ZONE_URL` in hubproject `dashboard` wijst naar `https://todo-rho-ten-19.vercel.app`; project `todo` heeft Deployment Protection alleen op previews, en dezelfde `SESSION_SECRET` en `ALLOWED_STRAVA_ATHLETE_IDS` (Production). Zonder sessie stuurt `/todo` door naar de Strava-login van de hub; `/todo/api/gezond` antwoordt zonder login. Nieuw gedeeld `SESSION_SECRET` voor beide: `scripts/deel-sessie.sh` in de todo-repo (logt Jan en de albumvrienden één keer uit). Verandert de allowlist, zet hem dan in beide projecten en deploy beide opnieuw.
- `/ide` praat nooit vanaf Vercel met de pc: de browser vraagt `<IDE_URL>/health` op (zonder Origin-header, dus de IDE-beveiliging blijft ongewijzigd). Alleen `https://…ts.net` wordt geaccepteerd. Geen iframe: de IDE opent in een eigen tab `melissa-ide`. Plek voor de lichte Melissa staat klaar in de "pc staat uit"-toestand.

## Onderwerpen en feiten die nu kloppen

### Hardlopen: marathonblok
- Blok van 15 weken, start ma 2026-12-07.
- **Blessure linkerkuit (sinds eind nov), aangepast 2026-12-28:** weken 4–6 (ma 28 dec t/m zo 17 jan) elke dag 5 km rustig (5:00–5:20), 35 km/week. Tempo, lange duurlopen en de 15 km van 31 dec vervallen; kracht blijft (ma en za/zo). Vanaf 18 jan staat het oude plan nog; bijstellen op basis van de opbouw. Logboek en regels: `content/blessure.md`; opbouw: `~/programming/sandboxes/sandbox-hardlopen/opbouw.md`.
- Doelen / wedstrijden (`RACES` in `plan.ts`):
  - ~~2026-12-31: 15 km~~ vervallen (blessure)
  - 2027-01-24: halve marathon, < 1:20 (3:47/km), A-race
  - 2027-02-07: Asselronde 25 km (Apeldoorn), 1:36 (3:50/km)
  - 2027-03-20: **marathon, 2:48 (3:59/km)**, A-race
- Weekvolume 99–135 km (piek week 13, 135 km), daarna twee weken taper.
- Vaste week: ma/wo/vr/zo 13 km rustig (ma en wo + 6×20 s versnellingen); di drempel alleen (bv. 3×3 km); do drempel met de groep (blokken); za lange duurloop 26–32 km met de groep, gels oefenen.
- Tempo's: rustig 5:00–5:20; drempel 3:52–3:58 met hartslag < 172 (leidend); LTHR ≈ 175; marathon ~4:00 (sub-3-groep 4:15–4:20).
- Filosofie: volume is de motor, langzaam lopen om veel te kunnen lopen; bij twijfel wint volume het van intensiteit.
- Recente prestaties: 10 mijl in 60:39 (basis voor alle tempo's), 3 km in 10:12 (eerste 3 km, rommelige race).
- Eigen oordelen per dag (`SESSION_VERDICTS`): 2026-12-07 slecht, "kuiten zonder vering, vroeg gestopt"; 2026-12-08 goed genoeg (loopband, hr-band viel uit).
- "Rondje-index": tempo op zijn vaste rustige rondje van ~13 km (12–14,5 km), omgerekend naar hartslag 140; sneller bij dezelfde hartslag = fitter (`loop.ts`). Gemiddelde over 7 rondjes.

### Kracht en kuiten (de "reps")
- Doel 2× per week, za of zo (na de lange duurloop) en ma, ~20 min, thuis, geen materiaal. Telt als gedaan zodra er een `WeightTraining`-activiteit in intervals.icu staat. Kracht stopt na 2027-03-08.
- Routine (`STRENGTH_ROUTINE`): calf raise op één been met gestrekte knie en met gebogen knie (soleus), elk 3×max, **+1 rep per sessie tot 25**; split squat 3×12; glute bridge op één been 3×12; RDL op één been 3×10; side plank 2×30 s.
- Kuitdoel (`CALF_GOAL`): 25 calf raises op één been, gestrekte knie, per been; links moet gelijk zijn aan rechts.
- "Vandaag 18 reps in plaats van 17" past precies hierbij: de calf-raise-opbouw met +1 per sessie.

### Blessure en herstel
- **Kuitblessure links** sinds eind november: logboek, pijnschaal, regels en overdracht in `content/blessure.md` ("overdracht" = wat Jan soms "handoff" noemt). Krachttest: `content/krachttest.md`. Het plan staat 28 dec t/m 17 jan op elke dag 5 km rustig.
- Hersteldata (live uit intervals.icu wellness): rusthartslag, HRV, slaap, fitness/vermoeidheid (CTL/ATL). Te zien in het hoofdstuk "Slaap & herstel" van `/trainingsplan`.
- Slaapregels (`SLEEP` in `nutrition.ts`): vaste opstaattijd, geen cafeïne na 14:00, geen alcohol voor di/do/za, binnen een uur eten na de avondtraining.

### Eten
- Basis (`NUTRITION_BASIS`): 71 kg, 178 cm, 23 jaar, ~3700 kcal, 185 g eiwit, 470 g koolhydraten per dag. Vaste standaarddag (`STANDARD_DAY`), rotatie van avondeten, 3 flessen water van 0,8 l. Zonder tellen.

### Hardlopen-notitieboek
- Claims (allemaal "open", tenzij anders): veel lopen is de basis; langzaam lopen om veel te kunnen lopen; 60 of 70% HRmax maakt weinig uit; sneller worden vraagt op den duur een efficiënte loopstijl; tempo van snelle km's maakt misschien uit; drempeltraining helpt (traint die weinig, de groep doet het niet ideaal). Verworpen: snelheidstraining voor de marathon ("mijn snelheid is prima").

### Album van de week (geen sport)
- Elke week één album voor vijf vrienden op een Discord-server; iedereen geeft een cijfer en commentaar; trekking elk kwartier via een Vercel-schedule.

## Waar het staat en hoe je het opvraagt of bijwerkt

- **Plan, doelen, tempo's, kracht, dagoordelen**: `src/lib/trainingsplan/plan.ts` (constanten `BLOCK_START`, `RACES`, `PACES`, `WEEK_TEMPLATE`, `ROWS`/`PLAN`, `SESSION_VERDICTS`, `CALF_GOAL`, `STRENGTH_ROUTINE`). Bijwerken = de constante aanpassen, `npm run build`, committen en pushen naar `main` (Vercel deployt).
- **Eten, slaap, water**: `src/lib/trainingsplan/nutrition.ts`, `reminders.ts`.
- **Notitieboek**: `content/hardlopen.md`. Regels: `## Claim` + `- Status: open|gesteund|verworpen`, optioneel `### Ondervinding`; Jans woorden niet verbeteren of afzwakken; elke wijziging loggen onder `## Revisies`.
- **Echte runs, kracht, wellness**: intervals.icu, athlete `i728033`. API `https://intervals.icu/api/v1/athlete/<id>/activities|wellness|events?oldest=YYYY-MM-DD&newest=YYYY-MM-DD`, Basic auth met gebruiker `API_KEY` en wachtwoord `INTERVALS_API_KEY`. Code: `src/lib/trainingsplan/intervals.ts`. De key staat in Vercel-env, niet in de repo (er is lokaal geen `.env.local`).
- **Afvinkregels**: `src/lib/trainingsplan/check.ts` (afstand ≥ 92%, reps binnen tempo, piek-eindhartslag < 172).
- **Database** (Neon Postgres): alleen `users` (Strava-tokens) en schema `aotw` (album). Geen trainingsdata.
- **Blessure en pijn**: `content/blessure.md` (logboek per run). Het aantal calf raises per sessie staat daar ook als stand.
- **Geplande workouts in intervals.icu** (de afvinklijst op home) komen niet uit `plan.ts`; Jan zet ze zelf in intervals.icu. Verandert het plan, dan moeten die events apart mee.

## Trefwoorden die naar dit project wijzen

hub, to-do, todo, IDE op afstand, pc staat uit, hardlopen, rennen, run, rondje, rondjes, duurloop, lange duurloop, drempel, threshold, intervallen, blokken, versnellingen, tempo, pace, hartslag, hr-band, LTHR, km, volume, weekvolume, marathon, halve marathon, 15 km, 10 mijl, 3 km, Asselronde, Apeldoorn, wedstrijd, PR, groep, sub-3, gels, taper, kuiten, kuit, calf raise(s), soleus, reps, kracht, krachttraining, split squat, glute bridge, RDL, side plank, blessure, herstel, HRV, rusthartslag, slaap, eetplan, kwark, havermout, intervals.icu, Strava, stafkaart, trainingsplan, afvinken, album van de week, AOTW, Discord-bot.

Voorbeelduitspraken:
- "Vandaag 18 reps in plaats van 17": calf-raise-opbouw (+1 per sessie tot 25), kracht.
- "Mijn kuiten voelden stijf / geen vering": kuitbelasting, zie `SESSION_VERDICTS` en `CALF_GOAL`.
- "Ik heb 3×3 km gedaan op 3:55" / "hartslag bleef onder 172": dinsdagdrempel.
- "27 km met de groep": zaterdag lange duurloop.
- "Vandaag kracht gedaan": telt mee voor 2× per week.
- "Hoe ver ben ik van de marathon / 2:48": het blok.
- "Ik denk dat veel lopen belangrijker is dan…": notitieboek `/hardlopen`.
- "Wat is het album van deze week": `/album`.
