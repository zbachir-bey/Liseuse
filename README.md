# Liseuse

Une petite appli de lecture de PDF, pensée pour l'iPhone mais utilisable aussi sur ordinateur. Tu importes tes PDF, ils deviennent des livres rangés sur des étagères, et tu les lis comme tu veux.

**Lien de l'appli : https://zbachir-bey.github.io/Liseuse/**

## Installer sur iPhone

1. Ouvre le lien ci-dessus dans **Safari**.
2. Touche le bouton Partager, puis **Sur l'écran d'accueil**.
3. Lance l'appli depuis son icône : elle s'ouvre en plein écran, sans barre Safari.

## Premiers pas

1. Crée un compte avec ton e-mail et un mot de passe (8 caractères minimum).
2. Touche **+** et choisis un PDF (30 Mo maximum) ou colle un lien. Tu peux aussi prendre un livre gratuit dans l'onglet **Bibliothèque**.
3. Le livre apparaît avec sa couverture, tirée de la première page. Touche-le pour le lire.

Tes livres sont enregistrés sur ton compte : tu les retrouves sur ton téléphone et sur ton ordinateur. Chaque compte est privé, personne d'autre ne voit tes livres.

## Fonctionnalités

**Mes livres**
- Un meuble avec tes étagères empilées, tes livres rangés par la tranche et quelques objets de décor. Touche un livre : il sort de l'étagère et s'ouvre.
- Bouton **+ Étagère** pour en créer une. Bouton **Ranger** pour renommer, déplacer ou supprimer une étagère, glisser les livres d'une étagère à l'autre et les espacer. À la souris, on peut glisser un livre à tout moment. Supprimer une étagère ne supprime jamais ses livres.
- Touche le nom d'une étagère pour l'ouvrir en grand, en éventail, avec un tri (titre, lus récemment, ajoutés récemment).
- Ligne de reprise pour retrouver le dernier livre lu, et recherche.
- Modification d'un livre : titre, étagère, couleur de la jaquette et du titre, police, style de tranche, couverture, sens de lecture, suppression.
- Import par fichier ou par lien : lien direct vers un PDF, page archive.org ou page Wikisource en français.
- **Apparence** : couleur de l'appli et des étagères au choix, claires ou sombres, avec ou sans objets de décor. Les réglages suivent ton compte.

**Bibliothèque**
- Des livres libres de droits à ajouter à tes étagères : une sélection de classiques français et arabes, et une recherche par titre ou auteur.
- [Wikisource](https://fr.wikisource.org) : le texte est mis en page par l'appli, il est donc net et peut être lu à voix haute.
- [Internet Archive](https://archive.org) : des livres anciens numérisés, publiés avant 1931.

**Lecture**
- Sur ordinateur, le livre s'ouvre en double page sur un bureau : maintiens le clic sur une page et tire-la pour la tourner. Les flèches du clavier marchent aussi. Les livres en arabe se feuillettent de droite à gauche.
- **Zoom** jusqu'à 400 % : écarte deux doigts sur téléphone ; sur ordinateur, boutons − et +, double-clic ou Ctrl + molette.
- Trois modes : **Livre** (sur téléphone, la page se tourne en suivant ton doigt), **Défilement** (vertical) et **Texte** (le texte du PDF remis en page).
- Barre de progression pour sauter à n'importe quelle page. La page où tu t'arrêtes est mémorisée.
- Pages **sombres** (fond noir, texte blanc), taille et police du texte réglables (mode Texte).
- **Plein écran** pour masquer les barres.
- **Lecture audio** avec la voix de l'appareil : pauses à la ponctuation, choix de la voix, de la hauteur et de la vitesse.

## Limites

- La lecture audio et le mode Texte ne marchent que sur les PDF qui contiennent du vrai texte, pas sur les PDF scannés.
- Un PDF doit faire 30 Mo au maximum.
- La qualité de la voix dépend des voix installées sur l'appareil.

## Pour les curieux

Appli web sans framework (HTML, CSS, JavaScript), installable comme une appli (PWA). Les PDF sont affichés avec [PDF.js](https://mozilla.github.io/pdf.js/). Les livres de Wikisource sont composés en EB Garamond (licence dans `garamond-licence.txt`). Les comptes, les livres et les réglages sont stockés avec [Supabase](https://supabase.com), et l'appli est hébergée gratuitement avec GitHub Pages.
