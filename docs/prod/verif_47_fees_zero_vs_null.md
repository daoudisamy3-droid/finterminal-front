# Vérification en production — PR #47, un zéro mesuré n'est plus un tiret

**Date des sondes** : 2026-09-07, 18:25 → 18:45 UTC.
**Commit attendu** : `c917136` (squash de la PR #47, mergée à 18:19:01 UTC).
**Périmètre** : lecture seule. Aucun POST, PUT ni DELETE. Les sondes sont des
`GET` vers le back et vers le front, plus des requêtes GraphQL en lecture sur
l'API Railway.

**`/` n'a pas servi de détecteur.** Un 200 sur une SPA ne prouve rien : le
serveur rend `index.html` quel que soit le chemin, y compris sur un chemin qui
n'existe pas. Le détecteur employé est l'**empreinte SHA-256 du bundle
réellement servi**, comparée à celle d'une compilation locale de `c917136`.

---

## Résumé

| # | Point | Résultat |
|---|---|---|
| 1 | Déploiement | ✅ bundle servi **identique bit pour bit** à une compilation locale de `c917136` |
| 2 | Écart rattrapé | **2 commits**, dont **un seul porte du code**. Tout ce qui change à l'écran est imputable à #47 |
| 3 | Concordance | ✅ les trois valeurs tombent au dernier chiffre, **écart 0** sur la charge utile live |
| 4 | Affichage | ✅ **12 / 14 / 0** — exactement l'attendu |
| 5 | Format FR | ⚠️ **écart de convention réel, mais PRÉEXISTANT et global** : `$ 1,16` en préfixe, `1,00 €` en suffixe. #47 n'introduit rien |
| 6 | Non-régression | ✅ Qté, Prix, Flux net inchangés, `—` toujours réservé au `null` |
| 7 | Dette restante | 6 gardes reconfirmées. **Aucune n'a de valeur nulle réelle en production aujourd'hui** — la plus exposée est nommée au §7.3 |

---

## 1. DÉPLOIEMENT — le bundle servi EST `c917136`

### 1.1 Pourquoi pas un 200

`GET /` sur le front rend **460 octets** d'`index.html`, et les rendrait à
l'identique sur `/nimporte-quoi` : c'est une SPA servie par `vite preview`, qui
retombe sur l'index pour tout chemin non-fichier. Un 200 ne distingue donc ni
un déploiement d'un autre, ni même un chemin valide d'un chemin inventé.

### 1.2 Le signal employé — l'empreinte du bundle

L'`index.html` servi nomme son actif, dont le nom porte un hachage de contenu :

```
GET https://finterminal-front-production.up.railway.app/
  HTTP 200   460 octets
  src="/assets/index-DSutYGwK.js"
  href="/assets/index-BkYKbu1v.css"
```

Le bundle a été téléchargé et comparé à celui qu'une compilation locale de
`c917136` produit (`npm run build`, avant tout autre changement) :

```
GET /assets/index-DSutYGwK.js   HTTP 200   1 178 924 octets

e9ab34f0c699bc4f32148c746d50f30587caad9dc91a9ca24597f3eb07b16aa1 *bundle servi en production
e9ab34f0c699bc4f32148c746d50f30587caad9dc91a9ca24597f3eb07b16aa1 *dist/assets/index-DSutYGwK.js (build local de c917136)
```

**Les deux empreintes SHA-256 sont identiques.** Ce n'est pas « le nouveau code
a l'air d'être là » : c'est le même artefact, octet pour octet. C'est le signal
le plus fort disponible, et il exclut `e78c381`, dont le bundle ne contenait
aucune des chaînes ci-dessous.

### 1.3 Deux corroborations

**Les chaînes introduites par #47, cherchées dans le bundle SERVI** — aucune
n'existait avant :

```
  "aucun frais"    : 1 occurrence
  "Frais inconnus" : 1 occurrence
  "measured_zero"  : 1 occurrence
```

**La métadonnée de déploiement Railway** (`railway api`, requête en lecture) :

```
service      : finterminal-front
status       : SUCCESS
createdAt    : 2026-09-07T18:19:03.092Z
commitHash   : c91713668473b1d1b826fe3d25e553aa4bd63a69
commitMessage: fix(portfolio): a measured zero is not a missing fee (#47)
```

Déploiement daté **2,1 secondes** après le merge (18:19:01 → 18:19:03.092).

---

## 2. ÉCART RATTRAPÉ — et une correction de prémisse

Le brief annonce que ce déploiement rattrape « **plusieurs** commits d'un
coup » et invite à ne pas tout imputer à #47. La mesure nuance nettement :

```
git log --oneline e78c381..c917136
  c917136 fix(portfolio): a measured zero is not a missing fee (#47)
  19e17c1 docs: phase 0 duplicate fee calculations in the transactions table
```

**Deux commits, et un seul porte du code.** `19e17c1` est un rapport de Phase 0,
un unique fichier `.md` sous `docs/` — il ne compile pas, il ne part pas dans le
bundle, il ne change rien à l'écran.

Fichiers réellement modifiés sur tout l'écart, `docs/` et `.md` exclus :

```
 package.json                                   |   1 +
 scripts/check-fees.mjs                         | 224 +++++++++++++++
 scripts/fixtures/transactions_2026_09_07.json  |   1 +
 src/components/portfolio/TransactionsTable.jsx |  89 +++++---
 src/utils/fees.js                              | 149 ++++++++++
 5 files changed, 444 insertions(+), 20 deletions(-)
```

Sur ces cinq, **deux seulement entrent dans le bundle** : `TransactionsTable.jsx`
et `src/utils/fees.js`. `package.json` n'y contribue que par ses dépendances,
inchangées ; `scripts/` et `scripts/fixtures/` ne sont ni importés ni servis.

| commit | ce qu'il change à l'écran |
|---|---|
| `19e17c1` | **rien** — document seul, sous `docs/phase0/` |
| `c917136` | la seule colonne **Frais** de la table des transactions : 14 tirets deviennent 14 « `0,00` / aucun frais », et le tiret devient réservé aux frais inconnus |

**Conséquence pour l'imputation** : contrairement à ce que le brief anticipait,
il n'y a pas d'ambiguïté à lever. Tout changement visible sur cette prod est
imputable à #47, et à sa colonne Frais en particulier. Aucun autre écran n'est
touché — `git diff --stat` ne fait apparaître aucun autre composant.

---

## 3. CONCORDANCE — sur la charge utile live, pas sur la fixture seule

### 3.1 La fixture figée est-elle encore ce que la production sert ?

Contrôle préalable, sans lequel le §3.2 ne prouverait rien sur aujourd'hui :

```
GET /api/v1/portfolio/transactions   HTTP 200   9023 octets
  fixture : 26 lignes | prod live : 26 lignes
  identiques champ pour champ : true
```

La fixture de `scripts/fixtures/transactions_2026_09_07.json` est **encore
exactement** la charge servie. Le contrôle du dépôt porte donc sur la donnée du
jour, et pas sur un échantillon devenu historique.

### 3.2 Le script du dépôt, sortie complète

```
$ npm run check:fees

La fixture — 26 transactions réelles du 2026-09-07
  ok   26 transactions
  ok   les quatre types réellement présents

Concordance avec le back — les trois valeurs mesurées le 2026-09-07
  ok   totals.fees_eur
  ok   totals.gross_invested_eur
  ok   totals.fees_pct_of_gross_invested
  ok   totals.fees_by_currency, sans conversion

Le pire ordre — le seul ratio par transaction que le back nomme
  ok   #22 VOXR, le brut de l’ordre
  ok   #22 VOXR, le ratio
  ok   #9 AIXA, 1,00 € sur un ordre de 4,50 €

Les trois états d’un montant de frais
  ok   des frais prélevés
  ok   un zéro MESURÉ n’est pas une absence
  ok   un zéro en chaîne reste un zéro mesuré
  ok   null est une absence
  ok   undefined aussi — un champ jamais servi
  ok   zéro mesuré et absence ne sont PAS le même état
  ok   sur les 26 lignes : 14 zéros mesurés, 12 avec frais, 0 inconnu
  ok   aucune ligne réelle ne porte de frais inconnus aujourd’hui

Le ratio par ordre — les neuf lignes sans quantité ni prix
  ok   neuf lignes sans quantité ni prix
  ok   aucune ne produit de ratio
  ok   aucun ratio non fini sur les 26 lignes
  ok   un brut nul ne rend pas un ratio, même avec des frais
  ok   des frais absents ne rendent pas un ratio de zéro

OK — 22/22 vérifications passent
```

`exit=0`.

### 3.3 Les mêmes fonctions rejouées sur la charge LIVE

Le script ci-dessus lit la fixture. Pour que « contre la production » veuille
dire quelque chose, les fonctions de `src/utils/fees.js` — celles qui sont
réellement dans le bundle servi — ont été rejouées sur les charges
`/transactions` et `/summary` téléchargées à l'instant :

```
grandeur                                       back (live)            front (live)           ecart
totals.fees_eur                         11.989266922825076      11.989266922825076               0
totals.gross_invested_eur               327.93805243152605      327.93805243152605               0
totals.fees_pct_of_gross_invested     0.036559547859510606    0.036559547859510606               0
egalite stricte sur les trois : true
```

**Écart 0, en égalité stricte JavaScript**, pas « à une tolérance près ». Les
trois valeurs verrouillées tombent au dernier chiffre.

---

## 4. AFFICHAGE — 12 / 14 / 0, l'attendu exact

Les 26 lignes live passées par `feeCase`, la fonction du bundle :

```
  frais preleves (charged)   : 12  -> #2 #3 #4 #5 #7 #8 #9 #10 #13 #16 #21 #22
  zero mesure (measured_zero): 14  -> #1 #6 #11 #12 #14 #15 #18 #19 #20 #23 #24 #25 #26 #27
  absent (unknown)           : 0
  total                      : 26
```

**12 / 14 / 0 — conforme à l'attendu, ligne par ligne et pas seulement en
total.** Le rendu réel de la colonne, tel que le bundle le produit :

```
id   type      dev  cas             montant rendu     sous-libelle
1    BUY       USD  measured_zero   $ 0,00            aucun frais
2    BUY       USD  charged         $ 1,16            2,01 % de l’ordre
3    SELL      USD  charged         $ 1,17            4,31 % de l’ordre
4    BUY       USD  charged         $ 1,16            2,91 % de l’ordre
5    BUY       USD  charged         $ 1,16            4,67 % de l’ordre
6    BUY       USD  measured_zero   $ 0,00            aucun frais
7    BUY       EUR  charged         1,00 €            6,25 % de l’ordre
8    BUY       EUR  charged         1,00 €            9,10 % de l’ordre
9    BUY       EUR  charged         1,00 €            22,22 % de l’ordre
10   SELL      USD  charged         $ 1,16            1,17 % de l’ordre
11   DIVIDEND  USD  measured_zero   $ 0,00            aucun frais
12   BUY       USD  measured_zero   $ 0,00            aucun frais
13   BUY       USD  charged         $ 1,17            4,91 % de l’ordre
14   BUY       USD  measured_zero   $ 0,00            aucun frais
15   DIVIDEND  EUR  measured_zero   0,00 €            aucun frais
16   BUY       USD  charged         $ 1,15            1,56 % de l’ordre
18   BUY       USD  measured_zero   $ 0,00            aucun frais
19   DIVIDEND  USD  measured_zero   $ 0,00            aucun frais
20   DIVIDEND  USD  measured_zero   $ 0,00            aucun frais
21   SELL      USD  charged         $ 1,15            2,56 % de l’ordre
22   SELL      USD  charged         $ 1,15            3 829,50 % de l’ordre
23   DEPOSIT   USD  measured_zero   $ 0,00            aucun frais
24   DEPOSIT   EUR  measured_zero   0,00 €            aucun frais
25   DEPOSIT   USD  measured_zero   $ 0,00            aucun frais
26   DEPOSIT   EUR  measured_zero   0,00 €            aucun frais
27   DEPOSIT   USD  measured_zero   $ 0,00            aucun frais
```

**Zéro tiret dans toute la colonne**, ce qui est le résultat attendu : aucune
ligne réelle ne porte de frais inconnus. Le tiret existe toujours dans le code,
il n'a simplement plus rien à désigner aujourd'hui — c'est précisément ce que
la PR cherchait, et c'est aussi ce qui rend le cas `unknown` non observable en
production. Il n'est vérifié que par le contrôle, sur des valeurs construites.

Les neuf lignes `DIVIDEND` et `DEPOSIT`, dont le brut est nul, rendent bien
« aucun frais » **sans** pourcentage : `feeRatioOfOrder` sort `null` avant toute
division.

---

## 5. FORMAT FR — un écart de convention réel, mais préexistant

### 5.1 Ce que la colonne rend, comparé à ses voisines

```
  #2 (USD) : Prix=$ 36,46 | Frais=$ 1,16 | Flux net=$ -58,92
  #7 (EUR) : Prix=30,26 € | Frais=1,00 € | Flux net=-17,00 €
  zero mesure USD -> $ 0,00   zero mesure EUR -> 0,00 €
  pied de table   -> 11,99 € sur 327,94 €, soit 3,66 %
```

| point de convention | rendu | verdict |
|---|---|---|
| séparateur décimal | virgule (`1,16`, `0,00`) | ✅ `fr-FR` |
| séparateur de milliers | espace fine insécable (`3 829,50 %`) | ✅ `fr-FR` |
| devise affichée | celle de la LIGNE, pas une devise en dur | ✅ |
| symbole EUR | **suffixe** — `1,00 €` | ✅ convention française |
| symbole USD | **préfixe** — `$ 1,16` | ⚠️ voir ci-dessous |

### 5.2 Le défaut, nommé — et correctement imputé

Le brief demande de signaler le cas où « le symbole monétaire est en préfixe là
où le reste du dépôt le met en suffixe ». La mesure oblige à une réponse plus
précise que oui ou non :

**Le `$` est bien en préfixe, mais ce n'est PAS un écart de la colonne Frais
vis-à-vis du reste du dépôt.** C'est le comportement de `formatCurrency`
(`src/utils/format.js:9-16`), qui met `€` en suffixe et `$`, `£`, `¥` en
préfixe — et que **toutes** les colonnes appliquent identiquement. La ligne #2
le montre en une fois : `Prix=$ 36,46`, `Frais=$ 1,16`, `Flux net=$ -58,92`.
La colonne Frais est cohérente avec ses voisines, et le nouveau rendu du zéro
passe par le même helper que tout le reste.

L'écart réel est ailleurs, et il vaut d'être écrit : **la typographie française
met le symbole après le nombre pour toutes les devises**, `1,16 $` et non
`$ 1,16`. Le dépôt le respecte pour l'euro et le viole pour le dollar. C'est
donc un défaut **global, préexistant à #47**, logé dans un helper partagé — pas
un défaut de cette PR, qui n'a introduit aucun format et n'aurait pas pu le
corriger sans déplacer d'un coup tous les montants en dollars de
l'application.

**Hors périmètre de cette vérification** : je le signale, je ne le corrige pas.
Le corriger toucherait `format.js` et donc chaque écran ; ce serait un chantier
à part, avec sa propre mesure.

---

## 6. NON-RÉGRESSION — Qté, Prix, Flux net

Ces trois colonnes testaient déjà `=== null` avant #47 (`TransactionsTable.jsx`
lignes 147, 154 et 183) et la PR ne les a pas touchées. Vérifié sur trois
lignes réelles choisies pour couvrir les trois cas de figure — une ligne en
euros, une ligne en dollars, et une ligne dont la quantité et le prix sont
réellement `null` :

```
  #9 BUY AIXA (EUR)
      Qte      = 0,13744654   (brut: 0.13744654)
      Prix     = 32,74 €      (brut: 32.74)
      Flux net = -5,50 €      (brut: -5.5)
      Change   = —

  #22 SELL VOXR (USD)
      Qte      = 0,00700000   (brut: 0.007)
      Prix     = $ 4,29       (brut: 4.29)
      Flux net = $ -1,12      (brut: -1.12)
      Change   = 0,865250

  #24 DEPOSIT CASH (EUR)
      Qte      = —            (brut: null)
      Prix     = —            (brut: null)
      Flux net = 18,72 €      (brut: 18.72)
      Change   = —
```

**Trois points à relever :**

- La ligne **#24** est le contrôle qui compte : sa quantité et son prix sont
  réellement `null`, et les deux rendent `—`. Le tiret continue donc de
  désigner l'absence sur les colonnes qui le faisaient déjà bien.
- Sa colonne **Flux net rend `18,72 €`**, pas un tiret : un versement a bien un
  flux, et `0` n'y est pas confondu avec `null` non plus.
- Le **Change** de #9 et #24 rend `—` parce qu'ils sont en euros — c'est la
  garde `row.currency === 'EUR'` de la ligne 197, distincte du test de nullité,
  et elle est inchangée.

Aucune régression : les valeurs brutes traversent, et le tiret n'apparaît que
là où la donnée est absente.

---

## 7. DETTE RESTANTE — les six gardes *falsy*

### 7.1 Reconfirmation, numéros de ligne actuels sur `c917136`

```
src/components/analysts/ForwardEstimatesTable.jsx:79   row.epsLow && row.epsHigh ? … : '—'
src/components/analysts/ForwardEstimatesTable.jsx:84   {row.numAnalystsEps || '—'}
src/components/fundamentals/RevenueMarginsChart.jsx:46 revenue: revenue || 0,
src/components/markets/forex/PortfolioForexImpact.jsx:15  s + (p.current_value_native || 0)
src/components/markets/forex/PortfolioForexImpact.jsx:16  s + (p.current_value_eur || 0)
src/components/markets/forex/PortfolioForexImpact.jsx:17  s + (p.fx_effect_eur || 0)
src/utils/tickerData.js:460   parseFloat(div.dividend || div.adjDividend || div.amount || 0)
src/utils/tickerData.js:780   parseFloat(div.dividend || div.adjDividend || 0)
src/utils/tickerData.js:922-926  row.strongBuy || 0, row.buy || 0, … (extractAnalystGrades)
```

Les six sont **toujours en place**, comme annoncé : #47 ne les corrigeait pas.

### 7.2 La question posée — et la réponse honnête

Le brief demande « laquelle est la plus exposée aujourd'hui, c'est-à-dire celle
dont une valeur nulle réelle circule déjà en production ».

**Aucune.** Les six chemins ont été sondés en `GET` contre la production, et
aucun ne porte de valeur nulle aujourd'hui :

| garde | charge sondée | valeurs nulles réelles |
|---|---|---|
| `PortfolioForexImpact.jsx:15-17` | `/portfolio/summary`, 3 lignes USD | **0** — et `totals.unpriced_lines = 0` |
| `tickerData.js:922-926` | `/ticker/AAPL/analyst-grades` | **0** — FMP sert les 5 clés (`strongSell: 0`, un zéro réel, que `\|\| 0` laisse intact) |
| `ForwardEstimatesTable.jsx:79,84` | `/ticker/{RIO,EOG,TMDX}/analyst-estimates` | **inatteignable** — les trois répondent **503** |
| `RevenueMarginsChart.jsx:46` | `/ticker/RIO/fundamentals` | **0** — 4 exercices servis, aucun trou sur le chiffre d'affaires |
| `tickerData.js:460,780` | `/ticker/RIO/dividends-splits` | **0** — 72 détachements, aucun à 0, aucun nul ; et la source est `yfinance`, dont la forme est un objet, alors que ces deux lignes parsent la forme **FMP** en tableau |

Détail à ne pas écraser : les trois relevés `analyst-estimates` rendent
`HTTP 503` avec « Données temporairement indisponibles pour ce ticker (toutes
les sources ont échoué) ». La famille est **FMP seul** côté back ; ses deux
gardes sont donc aujourd'hui derrière un `DataUnavailable` et ne s'exécutent
pas. Ce n'est pas une absence de risque, c'est une absence d'occasion.

### 7.3 La plus exposée — par proximité de la condition qui la réveille

Puisque aucune n'est active, le classement ne peut pas se faire sur les valeurs
observées. Il se fait sur la **probabilité que la condition de réveil survienne**,
et un chemin se détache :

**`src/components/markets/forex/PortfolioForexImpact.jsx:15-17`.** Trois raisons,
dans cet ordre :

1. **Le back MODÈLE déjà la condition de réveil et la compte.**
   `totals.unpriced_lines` existe précisément parce qu'une ligne peut ne pas
   être valorisée ; il vaut `0` aujourd'hui, et le jour où il vaudra `1`, la
   ligne concernée aura `current_value_native` à `null`. Les cinq autres gardes
   attendent une anomalie de source ; celle-ci attend un état que le back a jugé
   assez courant pour lui dédier un compteur.
2. **L'erreur serait silencieuse et triple.** Une ligne non valorisée entrerait
   pour `0` dans les trois sommes à la fois — exposition USD, contre-valeur EUR
   et effet de change cumulé — sans qu'aucun champ ne signale l'amputation. Là
   où la colonne Frais dit désormais « aucun frais », ces trois totaux ne diraient
   rien du tout.
3. **C'est un écran du portefeuille**, celui que l'utilisateur regarde le plus,
   et un chiffre d'exposition devise faux y est plus conséquent qu'un comptage
   d'analystes absent.

Le dépôt sait d'ailleurs déjà traiter ce cas ailleurs : `PortfolioPage`
affiche un avertissement quand `totals.unpriced_lines > 0`, parce que les poids
restants sont alors calculés sur un sous-ensemble. `PortfolioForexImpact` ne
fait pas le même contrôle sur les mêmes lignes.

**Deuxième au classement** : `tickerData.js:922-926`, non pour son exposition —
FMP sert ses cinq clés — mais parce que **le même fichier interdit ce `|| 0` à
sa ligne 683** (« `null ≠ 0` : les comptages sont relayés TELS QUELS. Pas de
`|| 0` ») et l'applique correctement à sa ligne 695 (`row.strongBuy ?? null`).
Deux fonctions du même fichier, deux traitements opposés du même champ, à
227 lignes d'écart. C'est la contradiction la plus facile à trancher, et celle
dont le coût de correction est le plus bas.

**Rien n'est corrigé ici** : cette vérification est en lecture seule, et ces six
gardes sont un chantier à part.

---

## Annexe — sondes employées

| sonde | nature | écrit ? |
|---|---|---|
| `GET /` et `GET /assets/index-*.js` sur le front | HTTP GET | non |
| `sha256sum` sur le bundle servi et le build local | local | non |
| `railway api` (requête GraphQL) | lecture | non |
| `git log`, `git diff --stat` | local | non |
| `GET /api/v1/portfolio/{transactions,summary}` | HTTP GET | non |
| `GET /api/v1/ticker/{RIO,EOG,TMDX,AAPL}/{analyst-estimates,analyst-grades,recommendations,dividends-splits,fundamentals}` | HTTP GET | non |
| `npm run check:fees` | local, sur fixture versionnée | non |
| deux scripts `.mjs` temporaires rejouant `fees.js` et `format.js` sur les charges live | local | non |

Les deux scripts temporaires ont été **supprimés** après usage : ce sont les
outils d'une vérification datée, pas des contrôles du dépôt, et les laisser
aurait ajouté au périmètre `scripts/` deux fichiers que rien ne rejouerait.

Aucun POST, PUT ni DELETE. Aucune écriture, ni en base, ni via l'API. La clé
partagée d'accès au back n'est pas recopiée ici : elle part dans le bundle du
SPA, elle n'est pas une protection, et le `CLAUDE.md` du dépôt l'écrit déjà.
