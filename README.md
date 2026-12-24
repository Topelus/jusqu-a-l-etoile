# Jusqu'à l'étoile

Un sapin de Noël à gravir, en 3D dans le navigateur, sur une histoire du Bénin. La lumière du sapin est gardée dans une jarre percée : elle fuit, et le sapin s'est éteint. On monte de branche en branche avec la jarre. À chaque niveau, quelqu'un pose sa main sur un trou. Le dernier trou attend la main du visiteur : l'étoile s'allume et le sapin apparaît enfin en entier.

L'idée vient de la jarre trouée du roi Ghézo, dont chacun est invité à boucher un trou de ses doigts pour que l'eau ne se perde plus.

**À voir ici : https://topelus.github.io/jusqu-a-l-etoile/**

Projet réalisé pour le Christmas Dev Challenge 2026.

## La montée

1. **Les racines** : l'enfant pose la première main, sur la terre rouge, parmi des cadeaux emballés en pagne.
2. **Les grosses boules** : l'artisan d'Abomey. Quatre boules portent des emblèmes royaux, dans l'esprit des tentures appliquées : le requin de Béhanzin, l'ananas d'Agonglo, le bateau d'Agadja, le lion de Glèlè.
3. **Les guirlandes** : le pêcheur de Ganvié, dans sa pirogue, entre les cauris et les fanions vert, jaune et rouge. Les ampoules s'allument quand on passe dessus.
4. **Clochettes et gankogui** : le musicien. On joue « Vive le vent » en suivant la clochette qui brille. Des récades, les cannes-sceptres des rois du Danxomè, pendent aux branches, et un masque Guèlèdè veille.
5. **La cime** : l'Amazone, au clair de lune. Des lucioles s'envolent quand on frôle les branches.
6. **L'étoile** : la main du visiteur. La caméra recule : les villageois sont venus avec leurs lampes, un zémidjan passe, et le pays entoure le sapin. En tournant, on découvre l'Amazone, Bio Guéra, la place de l'Étoile Rouge, les palais royaux d'Abomey, Ganvié et les tata somba. On touche un monument pour s'y rendre ou lire son histoire.

Un message de Noël attend à chaque niveau. Les interactions sont facultatives : les mains se posent toutes seules au passage.

## Le matin de Noël

Au pied du sapin attendent **six cadeaux**. Cinq viennent des personnages de la montée : une camionnette en boîtes de conserve, une tenture cousue, une pirogue, un balafon qui joue, une récade. Le sixième s'ouvre en dernier et contient le vœu du visiteur, ou un vœu pour lui s'il n'en a pas écrit. Le dernier cadeau fait **lever le jour**. On peut ensuite revenir à la nuit.

« Voir le sapin d'ailleurs » emmène en haut de l'Étoile Rouge, près de l'Amazone, aux palais d'Abomey, dans une pirogue de Ganvié ou à bord d'un zémidjan qui fait le tour du sapin. On regarde librement autour de soi, et chaque lieu est présenté en deux phrases.

**Ton vœu** : on peut glisser son prénom et un vœu dans la jarre. Elle les porte jusqu'en haut, puis ils s'écrivent en étoiles dans le ciel. Rien n'est envoyé ni enregistré. « Garder une photo » en fait une image à partager.

**Commandes** : molette, doigt ou flèches du clavier. « Monter tout seul » fait la montée en 85 secondes environ, « Aller au sommet » y va directement. À la fin, on fait tourner le sapin en glissant, et « Offrir cette montée » crée un lien avec deux prénoms écrits sur l'étiquette du premier cadeau.

## Lancer le projet

```
npm install
npm run dev
npm run build
```

Le site compilé se trouve dans `dist/`. Pour que l'image de partage ait une adresse complète hors de Vercel, définir `SITE_URL` au moment du build.

## Comment c'est fait

- [Three.js](https://threejs.org) et Vite. Tous les décors sont générés par le code, sans modèle 3D ni photo importés.
- Le feuillage compte de 7 000 rameaux sur un petit téléphone à plus de 12 000 sur ordinateur, en vraies aiguilles, avec quatre niveaux de détail et quatre appels de dessin. Chaque rameau est éclairé par les ampoules les plus proches.
- La densité s'adapte à l'appareil, et la définition baisse d'elle-même si l'image ralentit (`?q=bas`, `moyen` ou `haut` pour forcer).
- Le son est entièrement synthétisé. La musique est calculée d'avance par `outils/musique.js`, puis lue en boucle : un ralentissement de l'image ne la coupe pas. Les bruitages sont fabriqués dans le navigateur. « Mon beau sapin » (traditionnel allemand), joué au balafon sur un motif de cloche ouest-africain, et « Vive le vent » (J. Pierpont, 1857) sont dans le domaine public pour la musique.
- Mouvement réduit respecté, navigation au clavier, messages lus par les lecteurs d'écran, page de repli sans WebGL.

Polices : Grenze et Grenze Gotisch (Omnibus-Type, licence OFL).
