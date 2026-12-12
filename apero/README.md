# Apéro

Lokale, deutschsprachige Demo für ein Quartier. Die Profile und historischen Treffen sind fiktiv. Bilder, Symbole und Schriften sind in der App enthalten.

## Ausprobieren

Öffne nach dem Entpacken die Datei `index.html` im Browser. Für verlässliche Speicherung kannst du alternativ im Ordner `apero` mit `python3 -m http.server 3000 --bind 127.0.0.1` einen lokalen Server starten und `http://127.0.0.1:3000/` öffnen.

- Mit **Ich bin dabei!** wählst du Dauer und Ankunft. Die Zeitleiste zeigt die Überschneidungen. Schraffierte Bereiche markieren die Anreise.
- Unter **Nachbarn** kannst du Personen hinzufügen und deren Zusagen über die Statusfelder simulieren. Über das Profilbild oben rechts änderst du deinen Namen und Treffpunkt.
- **Neu auslosen** verteilt die Rollen. Jede Rolle lässt sich auch einzeln vergeben.
- **Blitz-Apéro** startet die Runde und legt einen Eintrag in der Statistik an. **Beenden** hebt alle Zusagen der Runde auf.
- Über den Ortsnamen wechselst du die Region. In einer selbst erstellten Region startest du mit deinem eigenen Profil.
- **Demo zurücksetzen** ersetzt deine Änderungen durch die Beispieldaten.

## Daten und Bereitstellung

Alle Änderungen liegen ausschliesslich im lokalen Browserspeicher des jeweiligen Ursprungs. Ein anderer Browser oder eine andere Domain hat eigene Daten. Es gibt keinen Server für Profile, keine Push-Nachrichten und keine Synchronisation zwischen Geräten. Nutze Beispieldaten und trage keine vertraulichen Informationen ein.

Der Ordner lässt sich unverändert unter `/apero/` einer statischen GitHub-Pages-Website ablegen. Es ist kein Build erforderlich. Die Lizenzen der eingebundenen Bibliotheken und Schriften stehen in `assets/Lizenzen.txt`.
