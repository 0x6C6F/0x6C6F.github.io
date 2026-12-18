# Apéro

Lokale, deutschsprachige Demo für ein Quartier. Die Profile und historischen Treffen sind fiktiv. Bilder, Symbole und Schriften sind in der App enthalten.

## Ausprobieren

Öffne nach dem Entpacken die Datei `index.html` im Browser. Für verlässliche Speicherung kannst du alternativ im Ordner `apero` mit `python3 -m http.server 3000 --bind 127.0.0.1` einen lokalen Server starten und `http://127.0.0.1:3000/` öffnen.

- Mit **Bin dabei!** wählst du Dauer und Ankunft. Die Zeitleiste zeigt die Überschneidungen. Schraffierte Bereiche markieren die Anreise. Ziehe **Jetzt** auf der Zeitleiste, um zu sehen, wer zu einer bestimmten Uhrzeit da ist.
- Unter **Nachbarn** kannst du Personen hinzufügen und deren Zusagen über die Statusfelder simulieren. Über das Profilbild oben rechts änderst du deinen Namen und Treffpunkt.
- **Neu würfeln** verteilt die Rollen. Jede Rolle lässt sich auch einzeln vergeben.
- **Blitz-Apéro** startet die Runde und legt einen Eintrag in der Statistik an. **Beenden** hebt alle Zusagen der Runde auf.
- Über den Ortsnamen wechselst du die Region. In einer selbst erstellten Region startest du mit deinem eigenen Profil.
- **Demo zurücksetzen** ersetzt deine Änderungen durch die Beispieldaten.

## Daten und Bereitstellung

Alle Änderungen liegen ausschliesslich im lokalen Browserspeicher des jeweiligen Ursprungs. Ein anderer Browser oder eine andere Domain hat eigene Daten. Es gibt keinen Server für Profile, keine Push-Nachrichten und keine Synchronisation zwischen Geräten. Nutze Beispieldaten und trage keine vertraulichen Informationen ein.

Der Ordner lässt sich unverändert unter `/apero/` einer statischen GitHub-Pages-Website ablegen. Es ist kein Build erforderlich. Die Lizenzen der eingebundenen Bibliotheken und Schriften stehen in `assets/Lizenzen.txt`.

## Interaktives Panorama

Bewege die Maus über die Szene oder ziehe auf einem Touchscreen horizontal über die Gläser. Ein Klick, ein Tippen oder der Knopf **Anstossen** hebt die beiden Gläser. Tippe auf die Orange für einen Spruch und eine Runde Anstossen. Mit Tab und der Eingabetaste kannst du dieselbe Animation starten.

Die Szene wird in `scene.js` und `assets/spritz.js` in WebGL 2 gerendert. Der Fragment-Shader berechnet die Glaskelche, die Eiswürfel, die Flüssigkeit, den Rosmarin und die halben Orangenscheiben pro Bild. Für das Seepanorama, die Orangenscheiben und die Lichtreflexe im Getränk verwendet er KI-generierte Texturen. Ohne Grafikbeschleunigung und bei sehr niedriger Bildrate kommen 35 Ansichten und 20 Phasen des Anstossens aus demselben Shader zum Einsatz. Die Browser-Einstellung für reduzierte Bewegung deaktiviert die automatische Bewegung und die feinen Spritzer.
