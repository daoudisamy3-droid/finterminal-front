# Phase 0 — les calculs de frais dupliqués dans la table des transactions

**Date des mesures** : 2026-09-07.
**Dépôt** : `finterminal-front`, `main` à `e78c381`.
**Périmètre** : lecture et mesure seules. Aucune ligne de code produite, aucune
branche, aucune PR. Le back n'a été interrogé qu'en `GET`.

**Soupçon instruit** : `TransactionsTable.jsx` contiendrait deux calculs de
frais distincts, et l'un au moins divergerait du chiffre servi par le back.

---

## 0. Résumé exécutif

| Question | Réponse mesurée |
|---|---|
| Combien de calculs de frais dans `TransactionsTable.jsx` ? | **Trois**, pas deux — plus un helper de conversion partagé |
| Un troisième calcul ailleurs dans le front ? | **Oui, un** (`utils/transactionForm.js`), mais il calcule autre chose — ce n'est pas un doublon |
| Y a-t-il une divergence chiffrée avec le back ? | **NON. Aucune.** Les trois tombent au bit près sur les 26 transactions réelles |
| Frais cumulés | back `11.989266922825076` € / front `11.989266922825076` € — **écart 0,0000000000 €** |
| Ratio frais/brut | back `0.036559547859510606` / front `0.036559547859510606` — **écart 0** |
| Des `null` sur les frais ? | **Zéro** sur les 26 lignes. 14 lignes portent un `0` mesuré |
| Défaut de doctrine trouvé ? | **Oui, deux** — mais aucun n'est celui qu'on cherchait |
| Recommandation | **Ne pas corriger pour le chiffre.** Corriger pour la doctrine, dans un chantier de 1 fichier |

**Le soupçon est falsifié sur les nombres, et confirmé sur la structure.** La
duplication existe bel et bien — le front recalcule trois grandeurs que le back
sert déjà — mais elle ne produit aujourd'hui **aucun écart**. L'arbitrage
change donc entièrement : ce n'est pas un bug à réparer, c'est une dette à
solder, et deux défauts de doctrine qui n'ont rien à voir avec le soupçon
initial méritent plus d'attention que la duplication elle-même.

### Deux corrections de prémisse, avant tout le reste

Le brief énonce deux choses que la mesure contredit, et qui changent où l'on
regarde :

1. **`totals` n'est PAS servi par l'endpoint des transactions.**
   `GET /api/v1/portfolio/transactions` rend une **liste nue de 26 objets**,
   sans enveloppe et sans `totals` — c'est le contrat documenté de cet endpoint.
   L'objet `totals` vit sur `GET /api/v1/portfolio/summary`.
2. **Le champ ne s'appelle pas `fees_pct_of_gross` au total.** Au niveau
   `totals`, il s'appelle **`fees_pct_of_gross_invested`**. `fees_pct_of_gross`
   existe bien, mais **par position ouverte** (`open_positions[].fees_pct_of_gross`),
   et ce n'est pas la même grandeur (cf. §5.3).

---

## 1. LOCALISER — les calculs dans `TransactionsTable.jsx`

Le fichier fait 256 lignes, lues en entier. **Il contient trois calculs**, pas
deux, plus un helper que deux d'entre eux partagent.

### 1.0 Le helper partagé — `src/components/portfolio/TransactionsTable.jsx:102`

```js
const toEur = (value, tx) => (value ?? 0) * (tx.fx_rate_to_eur ?? 1);
```

Il n'est pas un calcul de frais à lui seul, mais il porte **les deux
coalescences** qui font le §3 : `?? 0` sur la valeur, `?? 1` sur le change.

### 1.1 CALCUL A — le total des frais — `TransactionsTable.jsx:104`

```js
const total = rows.reduce((sum, tx) => sum + toEur(tx.fees, tx), 0);
```

### 1.2 CALCUL B — le dénominateur brut — `TransactionsTable.jsx:105-107`

```js
const gross = rows
  .filter((tx) => tx.transaction_type === 'BUY')
  .reduce((sum, tx) => sum + toEur((tx.quantity ?? 0) * (tx.unit_price ?? 0), tx), 0);
```

Le ratio qui en découle est formé à l'affichage, **`TransactionsTable.jsx:250`** :

```js
{formatPercent(total / gross, { withSign: false })}
```

### 1.3 CALCUL C — le ratio par transaction — `TransactionsTable.jsx:163` et `:170`

```js
const brut = (row.quantity ?? 0) * (row.unit_price ?? 0);          // ligne 163
if (!row.fees) return <span className="text-text-tertiary">—</span>; // ligne 164
...
{formatPercent(row.fees / brut, { withSign: false })} de l’ordre    // ligne 170
```

**C'est le troisième, et il est d'une autre nature que A et B** : il ne s'agrège
pas, il ne convertit pas, il vit dans le rendu d'une cellule. C'est
vraisemblablement lui que le soupçon comptait comme « le second calcul », mais
A et B sont déjà deux grandeurs distinctes servies séparément par le back — d'où
trois.

### 1.4 Ce qui n'est PAS un calcul de frais dans ce fichier

`TransactionsTable.jsx:167` (`formatCurrency(row.fees, row.currency)`) est un
**affichage brut du champ servi**, sans arithmétique. Il est juste, et il est le
seul endroit du fichier qui montre les frais sans les transformer.

---

## 2. ÉTENDRE LA RECHERCHE — le reste du front

`git ls-files | xargs grep -n -i -E "fees|frais|fee_|_fee"` sur l'intégralité
des fichiers versionnés : **45 résultats**, dépouillés un par un.

### 2.1 Le seul autre endroit où des frais entrent dans un calcul

**`src/utils/transactionForm.js:33-45`**, la fonction `suggestedNet` :

```js
export function suggestedNet(type, quantity, unitPrice, fees) {
  ...
  const f = fees === '' || fees === null || fees === undefined ? 0 : Number(fees);
  ...
}
```

Appelée depuis `src/components/portfolio/TransactionForm.jsx:119`.

**Ce n'est PAS un troisième doublon**, et il faut le dire nettement plutôt que
de gonfler le compte : elle ne mesure rien du portefeuille. Elle **suggère** le
`net_cash_flow` d'une transaction *en cours de saisie*, `-(quantité × prix +
frais)` à l'achat, à partir de champs de formulaire qui n'existent pas encore en
base. Elle ne lit aucune transaction enregistrée, n'agrège rien, et le back n'a
aucune grandeur équivalente à servir puisque la ligne n'est pas créée.

Elle mérite quand même une mention pour une raison : **elle traite l'absence
correctement**, là où `TransactionsTable` ne le fait pas. Son docstring
(`transactionForm.js:7`) dit explicitement pourquoi elle teste `''`, `null` et
`undefined` plutôt que d'écrire `?? 0` ou `||`, et deux contrôles de
`scripts/check-transaction-form.mjs:73-74` verrouillent la distinction entre
« frais vides » et « frais à zéro ». Le bon comportement existe donc déjà dans
le dépôt, à quinze mètres du mauvais.

### 2.2 Homonymes écartés

- `src/utils/tickerData.js:1187` — `feesEarned: r.fees_earned ?? null` : les
  **jetons de présence des administrateurs** (gouvernance, DEF 14A). Rien à voir
  avec les frais de courtage. Note au passage : ce champ-là fait bien
  `?? null` et non `?? 0`.
- `src/components/governance/labels.js:55` — l'étiquette du même champ.
- `src/components/screener/ScreenerFooter.jsx:30` — le mot « frais » au sens de
  « données fraîches ».

### 2.3 Aucun autre agrégat de frais dans le front

Ni hook, ni sélecteur, ni utilitaire ne recalcule de frais. `PortfolioPage.jsx`
ne contient **aucune** occurrence de `fees` : la page qui monte la table
n'affiche elle-même aucun frais.

---

## 3. DÉCRIRE LA DIVERGENCE, AVANT DE LA MESURER

### 3.1 Sur quelles lignes chaque calcul porte

`useTransactions` (`src/hooks/useTransactions.js:26-32`) appelle l'endpoint des
transactions et rend la liste **entière**. `TransactionsTable.jsx:87-89` la trie
sans jamais la filtrer : `rows` contient donc **les 26 transactions**, tous
types confondus. La table n'a **aucun filtre à l'écran** — pas de recherche, pas
de sélection de période — donc `rows` ne dépend pas de ce que l'utilisateur
regarde.

| | ce qu'il additionne | sur quelles lignes | devise |
|---|---|---|---|
| **A** | `fees` | **les 26**, y compris `DEPOSIT`, `DIVIDEND` et `SELL` | convertie en EUR au taux du jour de la transaction |
| **B** | `quantity × unit_price` | **les `BUY` seuls** (13 sur 26) | convertie en EUR, idem |
| **C** | rien — c'est un quotient | **une ligne à la fois**, les 26 traversées | **devise native, aucune conversion** |

C n'a pas besoin de convertir : `fees` et `quantity × unit_price` sont dans la
même devise sur une même ligne, et le quotient est donc juste sans change. Ce
n'est pas un oubli, c'est correct.

### 3.2 Comment chacun traite une valeur absente — **et c'est ici que sont les défauts**

**A et B : `?? 0` et `?? 1`, deux coalescences, deux gravités différentes.**

- `(value ?? 0)` — des frais `null` seraient comptés **0 €**. C'est
  `null ≠ 0` violé : « je ne sais pas ce qu'a coûté cet ordre » deviendrait
  « cet ordre n'a rien coûté », et le total serait sous-estimé **en silence**,
  sans qu'aucun champ ne signale l'amputation.
- `(tx.fx_rate_to_eur ?? 1)` — **c'est le plus grave des deux, et de loin.** Un
  taux absent fait compter un montant en **dollars comme s'il était en euros**.
  Ce n'est plus une valeur manquante traitée en zéro, c'est une valeur
  **fausse** fabriquée : à un change autour de 0,86, une ligne de 1,16 $
  entrerait pour 1,16 € au lieu de 1,00 €, soit +16 % sur cette ligne. Et le
  résultat sort **sous un signe €** qu'il ne mérite pas — exactement le défaut
  que le commentaire des lignes 91-101 dit avoir corrigé pour les devises, mais
  qui revient par la porte du taux absent.

**C : `if (!row.fees)`, un test de VÉRACITÉ là où il fallait un test de
nullité.** `0` et `null` sont tous deux *falsy* en JavaScript : la ligne 164
rend le **même tiret** pour une ligne dont les frais valent zéro (un fait
mesuré) et pour une ligne dont les frais sont inconnus. Là encore `null ≠ 0`,
cette fois **dans l'affichage** plutôt que dans l'arithmétique — et le dépôt
sait déjà faire autrement à quatre lignes de là : `TransactionsTable.jsx:147`,
`:154`, `:182` et `:194` testent tous `=== null` explicitement. La colonne des
frais est **la seule du fichier** à employer un test de véracité.

**Ces trois traitements sont des défauts de doctrine indépendamment de tout
écart de chiffre.** C'est le point que le §4 va confirmer : ils ne produisent
aujourd'hui aucune erreur, et ils restent des défauts.

---

## 4. MESURER SUR LES 26 TRANSACTIONS RÉELLES

### 4.1 Ce que la production sert

```
GET /api/v1/portfolio/transactions   HTTP 200   9023 octets
  type de la réponse : list          (liste nue, aucune clé `totals`)
  nombre de lignes   : 26
  par type : BUY=13, DEPOSIT=5, DIVIDEND=4, SELL=4

GET /api/v1/portfolio/summary        HTTP 200   14204 octets
  totals.fees_eur                  = 11.989266922825076
  totals.gross_invested_eur        = 327.93805243152605
  totals.fees_pct_of_gross_invested = 0.036559547859510606
  totals.fees_by_currency          = {'USD': 10.430000000000001, 'EUR': 3.0}
  totals.orders                    = 17
  totals.orders_with_fees          = 12
```

### 4.2 Les calculs du front, reproduits à la main hors du composant

Le code de `toEur`, de A et de B a été transcrit tel quel en Python et appliqué
aux 26 lignes servies. Aucun arrondi intermédiaire : la comparaison porte sur
les flottants bruts.

```
CALCUL A  TransactionsTable.jsx:104   -> 11.989266922825076 EUR
CALCUL B  TransactionsTable.jsx:105-107 -> 327.93805243152605 EUR
RATIO     TransactionsTable.jsx:250   -> 0.036559547859510606
```

### 4.3 Les trois chiffres côte à côte

```
grandeur                                            back                 front                 ecart
frais cumules (EUR)                      11.989266922825       11.989266922825        0.000000000000
brut d'achat (EUR)                      327.938052431526      327.938052431526        0.000000000000
frais / brut                              0.036559547860        0.036559547860        0.000000000000

ecart en euros sur les frais   : +0.0000000000 EUR
ecart en euros sur le brut     : +0.0000000000 EUR
ecart sur le ratio             : +0.0000000000 (+0.000000 point de pourcentage)
affiche par le front           : 3.66 %
affiche par le back            : 3.66 %
```

**Écart nul, et pas « négligeable » : nul.** Les flottants sont identiques
jusqu'au dernier chiffre significatif. Le back calcule en `Decimal`, le front en
`Number`, et les deux produisent la même valeur — ce qui n'est pas une évidence
et mérite d'être noté : les montants en jeu sont assez petits, et les taux de
change assez courts, pour que la représentation binaire ne diverge pas.

### 4.4 Contrôle croisé — les frais par devise, sans conversion

```
front, natif non converti     : {'USD': 10.430000000000001, 'EUR': 3.0}
back, totals.fees_by_currency : {'USD': 10.430000000000001, 'EUR': 3.0}
```

Identiques, y compris la dérive binaire sur les dollars (`10.430000000000001`).
C'est le contrôle qui prouve que la concordance du §4.3 n'est pas un hasard de
compensation entre devises.

### 4.5 Décomposition de A par type — ce que le total absorbe

```
BUY         13 lignes       7.979239 EUR de frais
DEPOSIT      5 lignes       0.000000 EUR de frais
DIVIDEND     4 lignes       0.000000 EUR de frais
SELL         4 lignes       4.010028 EUR de frais
TOTAL       26 lignes      11.989267 EUR
```

**A additionne bien les frais de VENTE**, et le back aussi — d'où la
concordance. C'était le candidat le plus plausible à la divergence (un total
« de frais d'achat » comparé à un total « de tous les frais »), et il est
écarté : les 4,01 € de frais de vente sont des deux côtés.

À noter pour la lecture de la phrase à l'écran : le libellé dit « Frais cumulés :
11,99 € **sur 327,94 € d'achats bruts** ». Le numérateur contient les frais de
vente, le dénominateur ne contient que les achats. Ce n'est pas une erreur — le
back sert exactement le même rapport sous le nom `fees_pct_of_gross_invested` —
mais c'est une asymétrie que la phrase ne dit pas, et elle est identique des
deux côtés.

### 4.6 CALCUL C, reproduit lui aussi

Le back nomme un seul ratio par transaction, celui du pire ordre. Le front le
reproduit **exactement** :

```
back totals.fees_worst_order = {"transaction_id": 22, "date": "2026-08-06",
  "ticker": "VOXR", "transaction_type": "SELL", "currency": "USD",
  "gross_native": 0.03003, "fees_native": 1.15, "ratio": 38.29503829503829}

front, brut reproduit  = 0.007 x 4.29 = 0.03003
back,  gross_native    = 0.03003
front, ratio reproduit = 38.29503829503829
back,  ratio           = 38.29503829503829
ecart                  = 0.0
```

Les 26 lignes, telles que la colonne « Frais » les rend réellement :

```
id   type      tick   dev     fees           qty     prix        brut   fees/brut  affichage reel
1    BUY       CRWD   USD     0.00    0.06466465   386.61    25.00000              — (garde !row.fees)
2    BUY       NVO    USD     1.16    1.58420186    36.46    57.76000    0.020083  2.01 % de l'ordre
3    SELL      CRWD   USD     1.17    0.06466465   419.86    27.15010    0.043094  4.31 % de l'ordre
4    BUY       NVO    USD     1.16    1.02335129    38.97    39.88000    0.029087  2.91 % de l'ordre
5    BUY       RIO    USD     1.16    0.26562500    93.44    24.82000    0.046737  4.67 % de l'ordre
6    BUY       RIO    USD     0.00    0.27606007    90.56    25.00000              — (garde !row.fees)
7    BUY       AIXA   EUR     1.00    0.52875082    30.26    16.00000    0.062500  6.25 % de l'ordre
8    BUY       AIXA   EUR     1.00    0.33516315    32.79    10.99000    0.090992  9.10 % de l'ordre
9    BUY       AIXA   EUR     1.00    0.13744654    32.74     4.50000    0.222222  22.22 % de l'ordre
10   SELL      NVO    USD     1.16    2.60755315    38.06    99.24347    0.011688  1.17 % de l'ordre
11   DIVIDEND  RIO    USD     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
12   BUY       EOG    USD     0.00    0.19409938   128.80    25.00000              — (garde !row.fees)
13   BUY       EOG    USD     1.17    0.18491768   128.76    23.81000    0.049139  4.91 % de l'ordre
14   BUY       VOXR   USD     0.00    5.27240773     5.69    30.00000              — (garde !row.fees)
15   DIVIDEND  AIXA   EUR     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
16   BUY       TMDX   USD     1.15    0.99756790    74.01    73.83000    0.015576  1.56 % de l'ordre
18   BUY       VOXR   USD     0.00    3.93700787     5.08    20.00000              — (garde !row.fees)
19   DIVIDEND  VOXR   USD     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
20   DIVIDEND  EOG    USD     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
21   SELL      VOXR   USD     1.15    9.20241560     4.88    44.90779    0.025608  2.56 % de l'ordre
22   SELL      VOXR   USD     1.15    0.00700000     4.29     0.03003   38.295038  3829.50 % de l'ordre
23   DEPOSIT   CASH   USD     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
24   DEPOSIT   CASH   EUR     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
25   DEPOSIT   CASH   USD     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
26   DEPOSIT   CASH   EUR     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
27   DEPOSIT   CASH   USD     0.00    0.00000000     0.00     0.00000              — (garde !row.fees)
```

Le « **22,22 % sur un seul ordre de 4,50 €** » du docstring du composant est la
transaction **#9** (AIXA), et il est exact. Le pire ordre du portefeuille est
en réalité **#22**, à **3 829,50 %** — 1,15 $ de frais sur 0,03 $ de brut.

---

## 5. DÉSIGNER LE COUPABLE

### 5.1 Il n'y en a pas

**Aucun des trois calculs ne diverge.** A, B et C tombent au bit près sur les
valeurs servies par le back. Le soupçon est falsifié, et il faut le dire aussi
nettement qu'on l'aurait dit s'il avait été confirmé.

### 5.2 Pourquoi ils concordent — et pourquoi ce n'est pas une garantie

Ils concordent parce que les deux implémentations appliquent la **même
définition** :

- même périmètre de lignes — le back agrège lui aussi les frais de vente ;
- même règle de change — `fx_rate_to_eur` de la ligne, le taux du **jour de la
  transaction**, et non un spot d'aujourd'hui ;
- même dénominateur — `Σ quantité × prix` sur les seuls achats, **frais exclus**.

C'est une concordance de **définitions**, pas une contrainte. Rien dans le
dépôt ne la maintient : aucun test front ne compare les deux, et
`scripts/check-portfolio-series.mjs` ne couvre pas les frais. Le jour où le back
changera sa définition — inclure les frais de vente au dénominateur, changer de
règle de change, exclure une ligne — **l'écran divergera sans que rien
n'échoue.** C'est la vraie dette : pas un écart, une absence de laisse.

### 5.3 Ce que le back sert et que le front n'a PAS de raison de recalculer

| grandeur front | équivalent servi par le back |
|---|---|
| A, ligne 104 | `totals.fees_eur` — **exactement la même chose** |
| B, lignes 105-107 | `totals.gross_invested_eur` — **exactement la même chose** |
| ratio, ligne 250 | `totals.fees_pct_of_gross_invested` — **exactement la même chose** |
| C, ligne 170 | **aucun équivalent par transaction**, sauf pour la ligne #22 via `totals.fees_worst_order.ratio` |

**C est le seul des trois qui a une raison d'exister.** Le back sert bien un
`fees_pct_of_gross`, mais **par POSITION** — `open_positions[].fees_pct_of_gross`,
agrégé sur tous les achats d'un titre :

```
RIO    fees_native=1.16   gross_invested_native=49.8199999392    fees_pct_of_gross=0.023256121762348935
AIXA   fees_native=3.0    gross_invested_native=31.4899992213    fees_pct_of_gross=0.09526834151112917
EOG    fees_native=1.17   gross_invested_native=48.8100006208    fees_pct_of_gross=0.02397049754392778
TMDX   fees_native=1.15   gross_invested_native=73.830000279     fees_pct_of_gross=0.015576323928676762
```

Ce n'est **pas** le ratio d'une transaction : le 9,53 % d'AIXA agrège trois
achats dont l'un est à 22,22 %. Une table qui affiche une ligne par transaction
ne peut donc pas remplacer C par ce champ.

> **Correction d'une note antérieure du dépôt.** `docs/pr19_phase0.md:557-558`
> écrit : « ligne 170 : `row.fees / brut` — or `fees_pct_of_gross` est servi
> **par ligne** ». C'est ambigu et, lu comme « par ligne de transaction »,
> faux : il est servi par **position**. La ligne 170 n'a pas d'équivalent servi.

### 5.4 Ce qui est vraiment en défaut, et que le soupçon ne visait pas

Deux défauts de doctrine, réels, indépendants de tout écart de chiffre :

| # | où | nature | actif aujourd'hui ? |
|---|---|---|---|
| **D1** | `:102` `(tx.fx_rate_to_eur ?? 1)` | un taux absent fait compter des dollars comme des euros — une valeur **fausse**, pas une valeur manquante | **non**, 0 ligne concernée |
| **D2** | `:164` `if (!row.fees)` | `0` mesuré et `null` inconnu rendent le même tiret | **oui, sur 14 lignes** |

`(value ?? 0)` de la ligne 102 est un troisième cas, plus bénin : il traite un
`null` en `0` dans une somme, ce qui sous-estime en silence. Dormant lui aussi.

**D2 est actif.** Quatorze des vingt-six lignes affichent « — » à la colonne
Frais, et toutes le font pour un `0` réel. Le tiret est donc aujourd'hui
toujours honnête *par accident* : il n'existe aucune ligne à frais inconnus pour
le démentir. Le jour où il y en aura une, elle sera indiscernable d'un ordre
sans frais — et un ordre sans frais est une bonne nouvelle, un frais inconnu
n'en est pas une.

---

## 6. LE CAS `null`, MESURÉ

Les 26 lignes réelles, champ par champ :

```
  fees               null=0    valeur 0=14
  fx_rate_to_eur     null=0    valeur 0=0
  quantity           null=9    valeur 0=0
  unit_price         null=9    valeur 0=0
  net_cash_flow      null=0    valeur 0=0
  dividend_amount    null=22   valeur 0=0
  isin               null=5    valeur 0=0
  company            null=5    valeur 0=0
```

- **`fees` : aucun `null`.** Attendu — la colonne est `nullable=False,
  default=0.0` côté back. Les coalescences `?? 0` sur les frais sont donc
  **inatteignables par cette voie**, aujourd'hui.
- **`fx_rate_to_eur` : aucun `null`.** Attendu également : le back lève
  désormais un 503 plutôt que d'enregistrer un change nul. Des lignes
  antérieures à cette garde auraient pu en porter ; il n'y en a pas.
- **`quantity` / `unit_price` : 9 `null`**, exactement les 4 `DIVIDEND` et les
  5 `DEPOSIT` (`#11, #15, #19, #20, #23, #24, #25, #26, #27`). Aucun n'est un
  ordre.

### Comment chaque calcul traite ces neuf lignes

- **A** les inclut, et c'est juste : leurs frais valent `0`, elles ajoutent
  `0` au total.
- **B** ne les voit jamais : le filtre `transaction_type === 'BUY'` les écarte
  avant toute lecture de `quantity`. Le `?? 0` des lignes 106-107 est donc lui
  aussi **inatteignable** — un `BUY` a toujours ses deux champs, le back
  l'impose.
- **C** les traverse : `brut` y vaut `0 × 0 = 0`. Mais toutes ont `fees === 0`,
  donc la garde de la ligne 164 sort avant, et la division par zéro de la ligne
  170 **n'est jamais atteinte**. Elle est de surcroît protégée par le
  `brut > 0` de la ligne 168.

**Aucune division par zéro, aucun `NaN`, aucun `Infinity` sur le jeu réel.** Ce
n'est pas de la chance : les trois gardes se recouvrent. C'est aussi ce qui rend
D1 et D2 **dormants** plutôt qu'inoffensifs — ils ne sont pas atteints, ils ne
sont pas empêchés.

---

## 7. PÉRIMÈTRE CHIFFRÉ d'une correction éventuelle

### 7.1 Ce qui dépend de ces calculs aujourd'hui

Un seul affichage : le paragraphe de pied de table,
`TransactionsTable.jsx:246-253`, qui rend la phrase « Frais cumulés : 11,99 €
sur 327,94 € d'achats bruts, soit 3,66 % ». Plus la colonne « Frais » elle-même
pour C. **Rien d'autre dans le front n'en dépend** : `PortfolioPage.jsx` ne
contient aucune occurrence de `fees`, et aucun autre composant ne les lit.

### 7.2 La correction est bon marché, et voici pourquoi

`totals` est **déjà chargé sur la même page**. `PortfolioPage.jsx:116` le
destructure du résumé, et monte `<TransactionsTable />` à la ligne 447 **sans
lui passer aucune prop**. Le chiffre qui fait autorité est donc à quelques
lignes du code qui le recalcule ; aucun appel réseau supplémentaire n'est
nécessaire.

| fichier | changement | volume |
|---|---|---|
| `src/components/portfolio/TransactionsTable.jsx` | supprimer A, B et le ratio ligne 250 ; lire `totals` (prop ou `usePortfolioSummary`) ; remplacer `!row.fees` par `row.fees === null` ; **garder C** | ~25 lignes retirées, ~10 ajoutées |
| `src/pages/PortfolioPage.jsx` | passer `totals` en prop | 1 ligne |

**Deux fichiers.** Zéro fichier back.

### 7.3 Faut-il supprimer un calcul, ou les deux ?

- **A : supprimer.** Doublon exact de `totals.fees_eur`.
- **B : supprimer.** Doublon exact de `totals.gross_invested_eur`.
- **Le ratio ligne 250 : supprimer.** Doublon exact de
  `totals.fees_pct_of_gross_invested`.
- **C : GARDER.** Le back ne sert aucun ratio par transaction. Le supprimer
  ferait perdre l'information la plus utile de la table — le 22,22 % de #9 et
  le 3 829,50 % de #22 — pour un gain nul. Seule sa **garde** est à corriger.

Une nuance à ne pas manquer : lire `totals` **couple la table au résumé**. Si
`/summary` échoue et que `/transactions` répond, la table affiche aujourd'hui
ses frais quand même. Après correction, elle devrait afficher le tableau **sans
le pied de page**, et le dire — pas retomber sur un recalcul local, ce qui
rétablirait le doublon qu'on vient d'ôter.

---

## 8. RECOMMANDATION

**Ne pas corriger pour le chiffre. Corriger pour la doctrine, sans urgence.**

L'argument d'abandon est solide et mérite d'être posé en premier : la
duplication ne produit **aucun écart** sur les 26 transactions réelles, elle
n'induit personne en erreur, et le pied de table affiche exactement ce que le
back affirme. Un chantier justifié par « le front recalcule » sans écart mesuré
serait un chantier justifié par l'esthétique.

Trois choses le contredisent, et elles ne pèsent pas pareil :

1. **D2 est actif et c'est un défaut de doctrine, pas de style.** Quatorze
   lignes rendent un tiret pour un zéro mesuré ; le jour où une ligne portera
   des frais inconnus, elle rendra le même. La correction tient en un
   caractère : `!row.fees` → `row.fees === null`, alignée sur les quatre autres
   colonnes du même fichier. **C'est la seule partie que je recommanderais de
   faire seule, tout de suite, si l'on ne fait rien d'autre.**
2. **D1 est dormant mais fabrique une valeur fausse**, pas une valeur manquante.
   `?? 1` sur un change est d'une autre nature que `?? 0` sur un montant.
3. **La concordance n'est tenue par rien.** Aucun test ne compare A et B au
   `totals` servi. Elle survivra jusqu'au premier changement de définition côté
   back, et elle cassera **en silence**.

**Séquencement proposé** : D2 seul d'abord — un caractère, aucun couplage, aucun
risque. Puis, si et seulement si le back change quelque chose aux frais,
supprimer A, B et le ratio au profit de `totals`. Le point 3 est un argument de
prévention, et un argument de prévention ne justifie pas de coupler deux
endpoints tant qu'aucun écart n'est mesuré.

**Ce qui serait à refuser** : supprimer C au motif que « le front ne calcule
pas ». Le back ne sert pas cette grandeur, et la règle « aucun calcul financier
au front » vise les reconstructions de séries, pas la division d'un montant
servi par un autre montant servi sur la même ligne et dans la même devise.

---

## Annexe A — reproduire les mesures

```bash
curl -s -H "X-FinTerminal-Key: <la clé du bundle>" \
  "$API/api/v1/portfolio/transactions" -o tx.json
curl -s -H "X-FinTerminal-Key: <la clé du bundle>" \
  "$API/api/v1/portfolio/summary" -o summary.json
```

La clé n'est **pas** un secret fort : elle part dans le bundle du SPA servi au
navigateur. Elle arrête le balayage opportuniste, elle n'arrête pas quelqu'un
qui veut entrer, et elle n'est pas recopiée ici. Ne jamais la présenter comme
une protection.

Puis, en Python, transcrire `toEur`, A et B tels qu'ils sont écrits aux lignes
102 à 107, les appliquer aux 26 objets de `tx.json`, et comparer aux trois
champs de `summary.json` cités au §4.1. Les sorties complètes ont été écrites
dans des fichiers puis relues — aucune mesure de ce rapport n'a été tronquée
entre son calcul et sa lecture.

## Annexe B — ce qui n'a pas été fait, et pourquoi

- **Aucune ligne de code n'a été produite**, aucune branche, aucune PR :
  Phase 0 pure.
- **Aucun `POST`, `PUT` ni `DELETE`** vers la production. Les deux seules
  requêtes sont les `GET` de l'annexe A.
- **Le back n'a été modifié en rien**, et n'entre pas dans le périmètre de ce
  dépôt.
- **Le comportement de `TransactionsTable` n'a pas été observé dans un
  navigateur.** Les affichages du §4.6 sont *dérivés* du code lu et des données
  réelles, pas relevés à l'écran. La colonne d'affichage y est donc une
  reproduction fidèle du rendu attendu, pas une capture.
