# Liseuse

Une petite appli de lecture de PDF, pensée pour l'iPhone mais utilisable aussi sur ordinateur. Tu importes tes PDF, ils deviennent des livres rangés sur des étagères, et tu les lis comme tu veux.

**Lien de l'appli : https://zbachir-bey.github.io/Liseuse/**

## Installer sur iPhone

1. Ouvre le lien ci-dessus dans **Safari**.
2. Touche le bouton Partager, puis **Sur l'écran d'accueil**.
3. Lance l'appli depuis son icône : elle s'ouvre en plein écran, sans barre Safari.

## Premiers pas

1. Crée un compte avec ton e-mail et un mot de passe (8 caractères minimum).
2. Touche **+** dans la barre du bas et choisis un PDF (30 Mo maximum).
3. Le livre apparaît avec sa couverture, tirée de la première page. Touche-le pour le lire.

Tes livres sont enregistrés sur ton compte : tu les retrouves sur ton téléphone et sur ton ordinateur. Chaque compte est privé, personne d'autre ne voit tes livres.

## Fonctionnalités

**Bibliothèque**
- Livres rangés par étagère, avec une barre de progression sur chaque couverture.
- Bandeau « À reprendre » pour retrouver le dernier livre lu.
- Recherche par nom.
- Modification d'un livre : nom, étagère, couverture personnalisée, suppression (bouton avec les trois points).

**Étagère en 3D**
- Tes livres posés sur des plateaux en verre, avec leur couverture, leur dos et leur épaisseur.
- Mode **Ranger** : glisse les livres pour les réordonner ou les changer d'étagère, et dépose-les à moitié sur un voisin pour les superposer, ou plus loin pour les espacer.
- Création, renommage, déplacement et suppression d'étagères.
- **Bannière** : une image en haut de l'étagère. Les couleurs de toute l'appli s'adaptent à elle.

**Lecture**
- Trois modes : **Livre** (la page se tourne en suivant ton doigt), **Défilement** (vertical) et **Texte** (le texte du PDF remis en page).
- Barre de progression pour sauter à n'importe quelle page. La page où tu t'arrêtes est mémorisée.
- Thème **sombre** (fond noir, texte blanc), taille et police du texte réglables (mode Texte).
- **Plein écran** pour masquer les barres.
- **Lecture audio** avec la voix de l'appareil : pauses à la ponctuation, choix de la voix, de la hauteur et de la vitesse.

## Limites

- La lecture audio et le mode Texte ne marchent que sur les PDF qui contiennent du vrai texte, pas sur les PDF scannés.
- Un PDF doit faire 30 Mo au maximum.
- La qualité de la voix dépend des voix installées sur l'appareil.

## Pour les curieux

Appli web sans framework (HTML, CSS, JavaScript), installable comme une appli (PWA). Les PDF sont affichés avec [PDF.js](https://mozilla.github.io/pdf.js/). Les comptes, les livres et les réglages sont stockés avec [Supabase](https://supabase.com), et l'appli est hébergée gratuitement avec GitHub Pages.


## Vue dans l'étagère

Appuie sur le titre d'une étagère (ou sur l'icône d'agrandissement) : les livres passent de la pose inclinée à la pose rangée, seule la tranche est visible. Fais ensuite glisser à gauche ou à droite pour défiler sans fin, en boucle. Touche le livre au centre ou « Lire » pour l'ouvrir, la flèche pour revenir.
