# Afspilleren

Hvert lydværk på genhoer.dk afspilles i et *interface*, der passer til den form, værket havde i
virkeligheden. Alt, hvad der har med afspilleren at gøre, ligger her i `src/player/`, adskilt fra
resten af hjemmesiden:

```
src/player/
  README.md            Det her
  STIL.md              3D-stilen: farver, streg, lys, dybde, mobil
  players.js           Samler værkernes indstillinger (fra vaerker/<værk>/player.js)
  AudioContext.js      Binder det hele sammen: ét værk er "det aktuelle" ad gangen (useAudio)
  Player.js            Afspilleren som overlay (?lyt), med værkets interface eller oversigten
  frame/               Rammen alle interfaces står i (PlayerShell), deres fælles dele
                       (SoundButton: værkernes ene knap, StartButton, keys, useEngineState) og
                       afspillerens knapper i sitets
                       værktøjslinje (PlayerControls, ListenButton, MiniPlayerProgress, TracksOverview…)
  interfaces/          Måderne at spille et værk på, ét i hver mappe og uden noget, der hører til
                       ét bestemt værk
    registry.js        Hvad hvert interface behøver (motor, tone, om det åbner afspilleren)
    index.js           Komponenterne efter navn
    timeline/ buttons/ loop/ countdown/ walk/
  kit/                 Byggesættet: det, der går igen i 3D (stilen, træer, buske, huse, biler,
                       veje, dis, tåge, himmel, regn). Se kit/README.md
  vaerker/             Én mappe pr. værk, navngivet efter værket, med det, der kun er dets:
    kanon-i-g3/        player.js; bunkeren (kanonstilling.js), skoven om den
                       (forest.js), scenen (QuadScene.js) og højttalernes niveauer (levels.js)
    53-sekunder-til-faelles/  player.js; højbanen, kabinen, sygehuset og stationerne (hoejbane.js)
                       og scenen (ElevatorScene.js)
    tvaerveje/         player.js; kortet over Nakskov (nakskov.js)
    troldetoner/       player.js; instrumentet (instrument.js)
    under-overfladen/  player.js: lagene, stemmerne og tiderne fra patchen
    files.js           cdn() og placeholder()
    scenes.js maps.js instruments.js   Finder et værks scene, kort og instrument ud fra navnet
  scene/               Scenen alle 3D-interfaces står på: kamera og lys (stage.js), fotoet
                       bag 2D-interfacene (PhotoBackdrop.js)
  audio/               Lydmotorerne (det man hører), og stream.js og mp3.js, der spiller lange MP3'er i bidder
```

Resten af sitet bruger kun `AudioContext.js` (`AudioProvider`, `useAudio`), `Player.js`,
`frame/PlayerControls.js`, `frame/TracksOverviewButton.js`, `interfaces/registry.js` (om et værk
åbner afspilleren) og `players.js` (gennem `src/data/projects.js`).

## Et værks afspiller

Hvert værks indstillinger ligger i dets egen mappe, `vaerker/<værk>/player.js`, og `players.js`
samler dem og lægger et `player`-objekt på projektet fra genhoer-data (`projects.json`):

```js
// vaerker/tvaerveje/player.js
export const player = { interface: 'walk', map: 'nakskov', places: [...], characters: [...] };
```

Et værk med en lydfil (`audio` fra genhoer-data) og ingen linje her får **tidslinjen**. Lydfilen, artwork til
låseskærmen og kapitlerne (`segments`: titel, start og et billede i landskab og portræt) sættes i dashboardets
medievindue Lyd og kommer med `projects.json`. Tidslinjen viser kapitlets portræt op til 768 px bredde og ellers
landskabet, samme grænse som coverbillederne (`interfaces/timeline/TimelinePlayer.js`); et kapitel uden billede viser
coveret. Med `scene: true` står værkets 3D-scene (`vaerker/scenes.js`) bag tidslinjen i stedet for fotoet og
kapitelbillederne (Kanon i G3, se nedenfor), og `opens: true` åbner afspilleren fra projektsiden. Et værk med sin
egen linje her og et andet interface end tidslinjen spiller sine egne filer, så lydfil og
kapitler fra genhoer-data gælder ikke for det, og `/afspillere.json` (`src/app/afspillere.json/route.js`) fortæller
dashboardet, hvilke værker det er. Et værk uden lyd får ingen afspiller. Lydfiler, der endnu ikke ligger på CDN'et, skrives som
`placeholder:<navn>?s=<sekunder>&seed=<tal>` og syntetiseres i browseren (`placeholder()` i `vaerker/files.js`, `audio/placeholder.js`);
byt strengen ud med filens URL, og intet andet ændrer sig.

Indstillingerne hører hjemme i genhoer-data på sigt (en `afspiller`-blok under `hjemmeside` i
projektfilen, skrevet ind i `projects.json` af Data-workflowet). Indtil da ligger de i værkernes mapper, så de
overlever, at `projects.json` skrives forfra.

## Interfacene

| interface   | værk                    | motor        | hvad man gør |
|-------------|-------------------------|--------------|--------------|
| `timeline`  | de fleste               | `file`       | Spoler på en linje med ét stykke pr. kapitel; kapitelmarkøren til venstre åbner kapitellisten; tastatur (mellemrum, pile, 1–9). Kanon i G3 har `scene: true`: kanonstillingen i 3D bagved (`interfaces/timeline/SceneBehind.js`, `vaerker/kanon-i-g3/`: `QuadScene.js`, og `kanonstilling.js`, bygget i kode efter Jørgen Lumbyes opmåling, snit og tegninger (hanstholmregistreringen.dk) og fotos, maskinblokken og sideblokkene flade for flade med rigtige huller, så ingen samlinger ses), lytteren som en kugle over midten; bølger går fra de fire højttaleres pladser ind mod kuglen, så kraftigt som hver spiller. Lyden er ét binauralt mix af de fire (`kanon-i-g3-binaural.mp3`, bedst med hovedtelefoner); hvor kraftigt hver højttaler spiller, er regnet ud på forhånd fra de fire monofiler, 20 gange i sekundet (`levels.js`), og læses ved filens tid. Man drejer og går ned i rummet med musen, en finger, hjulet eller ←/→ og ↑/↓ (ikke på linjen, hvor pilene spoler); det ændrer billedet, ikke lyden |
| `buttons`   | Troldetoner             | `instrument` | Trykker på fem knapper (`frame/SoundButton.js`) over værkets foto, der spiller toner over et musikloop (`audio/Instrument.js`, `interfaces/buttons/`; instrumentet i `vaerker/troldetoner/`) |
| `loop`      | Under overfladen        | `loop`       | Et loop kører under overfladen; knappen bringer det op, holder det oppe så længe den holdes nede, og hvert tryk starter nedtællingen forfra (`audio/Loop.js`, en port af installationens Pd-patch). To lag af samme loop i takt: wet, som man hører i ro, og dry, som knappen bringer op (`layers`, `levels`, `surface`). For hver `every`. gang knappen bringer loopet op, spiller den næste stemme, også i dry og wet, mens loopet dukkes (`voices`; ringen løber ned gennem tiden ved overfladen og fade-out, så den er tom, når loopet er nede). Under overfladens loop er 28 minutter og kan ikke dekodes helt (600 MB pr. lag), så lagene streames: hentes i bidder med Range og dekodes ti sekunder ad gangen, skåret ved samme sample i begge filer (`audio/stream.js`, `audio/mp3.js`). Indstillingerne og ændringerne fra patchen står i `vaerker/under-overfladen/player.js` |
| `countdown` | 53 sekunder til fælles  | `file`       | Elevatorens knap og display: intet spiller, før knappen trykkes; hvert tryk er en tur med den næste af tolv variationer. Med `model: true` står højbanen bagved i 3D i stedet for fotoet (`vaerker/53-sekunder-til-faelles/`: `ElevatorScene.js`, `hoejbane.js`, med huse, træer, biler og dis fra `kit/`): kabinen kører fra den ene ende til den anden i nedtællingens tempo, og variationer med `stopAt` går i stå på vejen med blinkende lampe, hvorefter billedet fader ud og ind med kabinen ved den anden station, hvor næste tur starter; `weather: 'storm'` giver regn, tåge og lyn under turen (`weather.js`). Filerne er `viborg-2026/audio/1.mp3`–`12.mp3`; turene går frem og tilbage (ulige fra hospitalet), variation 5 og 8 har lange og korte sekunder, 7 går i stå ved 25, og 3 kører i storm. Vinklen er fast; under en tur zoomer billedet ind og følger kabinen, bagefter ud igen. Over knappen står variationen (nummer og titel, fra Lykkerus til Standard), som åbner listen over alle tolv — samme vælger som tidslinjens kapitler (`frame/Picker.js`): den valgte bliver næste tur, som knappen starter, og står kabinen ved den forkerte station, fader billedet, mens den flyttes |
| `walk`      | Tværveje                | `file`       | Byen i 3D (`interfaces/walk/WalkScene.js`): gadenettet, havnen og byens markante bygninger (`vaerker/tvaerveje/nakskov.js`, ét lille udtræk på under 100 objekter; kirken, vandtårnet, Dronningens Pakhus m.fl. bygges med `kit/landmarks.js`) med huse langs gaderne, opdigtet ud fra gaderne alene (`kit/town.js`, `kit/houses.js`), og træer på havnepromenaden, torvet og i gårdene (`kit/trees.js`), i mørke gråtoner, klart i byen og opløst i en dis, der ligger fast, hvor byen slutter; hvert sted er en lyttestation (`kit/station.js`), en svævende kugle med lys på jorden under sig. På hvert sted de tre karakterers fortællinger, hver med sin knap (`frame/SoundButton.js`). Når en fortælling slutter, spiller den næste: resten af stedet, så det næste sted (kortet går med), og efter det sidste sted forfra ved det første, i ring (`interfaces/walk/Walk.js`) |

`interfaces/registry.js` siger, hvad hvert interface behøver (motor, lys eller mørk baggrund, om det
åbner afspilleren fra projektsiden, om filen looper). `interfaces/index.js` peger på komponenterne.

**Værker, der kun startes indefra** (`silent`: 53 sekunder til fælles og Tværveje) har deres egne
knapper til at starte lyden: elevatorknappen og fortællingerne. Udefra — play-knappen på projektsiden,
et cover i oversigten over værker, Lyt i værktøjslinjen — bliver man derfor kun ført ind i værket,
og intet spiller, før man trykker derinde (`frame/useListen.js`, som alle de steder bruger). Undtagelsen er
Tværveje (`playsFromOutside` i værkets `player.js`): udefra åbner den gåturen og starter den fortælling, der står
på pause halvvejs, og ellers den første (Aksel ved Det Gamle Færgeleje); kortet går med til fortællingens sted. De er
heller ikke på minispillerens bjælke: ingen fremdrift dér, og minispillerens knap sætter på pause,
genoptager en tur eller fortælling, der står på pause halvvejs, og ellers åbner den værket; for Tværveje
gør den som udefra og starter den første fortælling (`frame/PlayerControls.js`).
Tidslinjen og de andre almindelige afspilninger kører som før.

**Oversigten over værker** (`?lyt=vaerker`, `frame/TracksOverview.js`): et værk valgt dér fører også
til værkets projektside med afspilleren åben (`/<slug>?lyt`), så man står på det valgte værks side,
når man lukker afspilleren, og ikke på den side, man kom fra.

**Motorerne.** `file` er lydelementet i `AudioContext.js`: ét spor ad gangen, låseskærm og
baggrundsafspilning på telefoner. Værker med flere filer (countdown, walk) vælger selv en fil med
`playFile()`. De øvrige motorer er klasser i `audio/` med samme overflade: `start()`, `pause()`,
`dispose()`, `getState()` og `position` / `duration` til minispilleren. De oprettes i `play()`, så
klikket låser lyden op (iOS).

## Rammen

Alle interfaces står i `frame/PlayerShell.js`: værkets foto bagved (`scene/PhotoBackdrop.js`,
three.js hentes først når afspilleren åbnes), dæmpet og i sort-hvid, mørkere i top og bund;
interfacets knapper i baren nederst (`<Controls>`) med værkets titel (lille) og, hvor der er brug for
det, én linje om, hvordan værket spilles. Knapperne er værkernes ene knap, `frame/SoundButton.js`
(se `STIL.md`, Knappen). Afspilleren er mørk ligesom projektsidens hero, så man går
fra siden ind i rummet, hvor værket spiller. Headeren og værktøjslinjen bliver lyse ovenpå (`useChrome`).

**Fotoet.** Fotoet forskydes lidt, mens kameraet driver og følger musen eller en finger: det nederste
regnes for nært og det øverste for fjernt, så jorden bevæger sig lidt mere end himlen (`scene/stage.js`).

**Kun når den ses.** Et værks interface bygges først, når afspilleren åbnes på det (`Player.js`), og
bliver stående, når den lukkes, så en tur eller en gåtur fortsætter, hvor den var. En lukket afspiller
ligger lige under skærmen, og der tegner en 3D-scene ikke: `scene/loop.js` (`frameLoop`) holder
billederne an, til scenen er på skærmen igen. Tasterne hører også kun til afspilleren, mens den er
åben (`keyIsTaken`). Alt, en scene viser, skal derfor regnes ud fra lyden, ikke fra hvor længe scenen
har tegnet: den kan have holdt pause et stykke tid, eller være bygget på ny midt i et værk.

## Et nyt interface

1. En mappe i `interfaces/` med en komponent, der bruger `PlayerShell`, `Controls` og `useAudio()`
   (og `useEngineState()` for en motor). Intet, der hører til ét bestemt værk: et værks scene
   findes gennem `vaerker/scenes.js`. Tastatur: lad `keyIsTaken(e)` afgøre, hvad der ikke skal røres. En 3D-scene tegner med `frameLoop`.
2. En linje i `interfaces/registry.js` og i `interfaces/index.js`.
3. Skal det have sin egen lyd, en klasse i `audio/` og en linje i `audio/engines.js`.

## Et nyt værk

1. En mappe `vaerker/<værkets slug>/` med `player.js` (interfacet og dets indstillinger) og en
   linje i `players.js`.
2. Har det en 3D-scene, bygges den af byggesættet (`kit/`) og følger `STIL.md`; kun det, der er
   unikt for værket (en bunker, et sygehus), bygges i værkets mappe. Scenen nævnes i
   `vaerker/scenes.js`.

## Test

Repoet har ingen browsertest. Under udviklingen blev interfacene kørt igennem med
Playwright på desktop (1440 × 900) og iPhone 14: afspil og pause, spoling med mus og finger,
kapitellisten, tastaturet, knappen over overfladen og tiden under, nedtællingens tempo, gåturen
mellem stederne og den fortælling, der følger efter, og drejningen i rummet.
