# Liseuse

Une petite appli de lecture de PDF, pensée pour l'iPhone mais utilisable aussi sur ordinateur. Tu importes tes PDF, ils deviennent des livres rangés sur des étagères, et tu les lis comme tu veux.

**Lien de l'appli : https://zbachir-bey.github.io/Liseuse/**

## Installer sur iPhone

1. Ouvre le lien ci-dessus dans **Safari**.
2. Touche le bouton Partager, puis **Sur l'écran d'accueil**.
3. Lance l'appli depuis son icône : elle s'ouvre en plein écran, sans barre Safari.

## Premiers pas

1. Crée un compte avec ton e-mail et un mot de passe (8 caractères minimum).
2. Touche **+** en haut à droite et choisis un PDF (30 Mo maximum).
3. Le livre apparaît avec sa couverture, tirée de la première page. Touche-le pour le lire.

Tes livres sont enregistrés sur ton compte : tu les retrouves sur ton téléphone et sur ton ordinateur. Chaque compte est privé, personne d'autre ne voit tes livres.

## Fonctionnalités

**Bibliothèque**
- Tous tes livres sur une seule page, en éventail : le livre du centre est de face, les autres sont inclinés. Fais glisser, utilise la molette ou les flèches du clavier.
- Ligne de reprise pour retrouver le dernier livre lu.
- Recherche, tri (titre, lus récemment, ajoutés récemment) et filtre par étagère.
- Modification d'un livre : nom, étagère, couverture, sens de lecture, suppression.
- Thème clair et thème sombre.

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

Appli web sans framework (HTML, CSS, JavaScript), installable comme une appli (PWA). Les PDF sont affichés avec [PDF.js](https://mozilla.github.io/pdf.js/). Les comptes, les livres et les réglages sont stockés avec [Supabase](https://supabase.com), et l'appli est hébergée gratuitement avec GitHub Pages.
