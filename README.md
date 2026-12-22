# Jusqu'à l'étoile

Un sapin de Noël à gravir, en 3D dans le navigateur. Tout petit au pied d'un sapin immense et éteint, on réveille une petite lumière et on monte de branche en branche. Chaque niveau franchi allume ses guirlandes. Le sapin n'apparaît en entier qu'à la fin : c'est celui qu'on a soi-même allumé.

**À voir ici : https://topelus.github.io/jusqu-a-l-etoile/**

Projet réalisé pour le Christmas Dev Challenge 2026.

## La montée

1. **Les racines** : on réveille la petite lumière dans la neige, parmi les cadeaux.
2. **Les grosses boules** : elles se balancent et tintent quand on les pousse.
3. **Les guirlandes** : les ampoules s'allument quand on passe dessus.
4. **Clochettes et sucres d'orge** : on joue « Vive le vent » en suivant la clochette qui brille.
5. **Le givre** : on souffle la neige des branches.
6. **L'étoile** : on l'allume, la caméra recule, tout le sapin apparaît.

Un message de Noël attend à chaque niveau. Les interactions sont facultatives.

**Ton vœu** : on peut confier son prénom et un vœu à la petite lumière. Elle les porte jusqu'en haut, puis les écrit en étoiles dans le ciel. Rien n'est envoyé ni enregistré. « Garder une photo » en fait une image à partager.

**Clins d'œil au Bénin** : trois boules portent des emblèmes des rois du Danxomè, dans l'esprit des tentures d'Abomey (le requin de Béhanzin, l'ananas d'Agonglo, le bateau d'Agadja), et des maisons sur pilotis inspirées de Ganvié bordent la lagune au pied du sapin.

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
- Le son est synthétisé avec Web Audio. « Douce nuit » (F. X. Gruber, 1818) et « Vive le vent » (J. Pierpont, 1857) sont dans le domaine public pour la musique.
- Mouvement réduit respecté, navigation au clavier, messages lus par les lecteurs d'écran, page de repli sans WebGL.

Polices : Grenze et Grenze Gotisch (Omnibus-Type, licence OFL).
