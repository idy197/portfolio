# Portfolio de Godfroid Idy

En ligne : https://godfroid-idy.pages.dev

HTML, CSS et JavaScript, sans étape de compilation. Ouvrir `index.html` à travers un petit serveur local
(par exemple `npx serve`), car la 3D charge ses images par HTTP.

- `index.html` : les textes. Chaque `section.scene` correspond à une pose des téléphones.
- `style.css` : couleurs et tailles en haut du fichier.
- `scene.js` : les téléphones en 3D. `POSES` règle leur place à chaque section, `SCREENS` leur écran.
- `img/` : captures des applications, avec des données d'exemple.
- `vendor/three.min.js` : Three.js r147, licence MIT.

Sans WebGL, sans JavaScript ou avec les mouvements réduits, la page affiche des captures fixes.
Police : Hanken Grotesk (SIL Open Font License). iPhone est une marque d'Apple Inc., qui n'est pas associée à ce site.
