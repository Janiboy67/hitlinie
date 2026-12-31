# Hitlinie
Musikratespiel für 2 bis 10 Leute an einem Handy. Reine Webseite ohne Server und ohne Build-Schritt.

- `songs.js`: Songliste, eine Zeile je Song (`Jahr|Interpret|Titel`)
- `config.js`: Client-ID der eigenen Spotify-App (kein Geheimnis)
- `spotify.js`: Anmeldung (PKCE), Songsuche, Wiedergabe
- `app.js`, `style.css`: Spielablauf und Aussehen

Die Seite muss über https laufen. Ihre Adresse wird im Spotify-Dashboard als Redirect URI eingetragen.
Nur privat nutzen: Spotifys Developer Policy (III.2) verbietet Spiele mit der Spotify-Plattform.
