# Apéro

Lokale, deutschsprachige Demo für ein Quartier. Die Profile und historischen Treffen sind fiktiv. Bilder, Symbole und Schriften sind in der App enthalten.

## Ausprobieren

Öffne nach dem Entpacken die Datei `index.html` im Browser. Für verlässliche Speicherung kannst du alternativ im Ordner `apero` mit `python3 -m http.server 3000 --bind 127.0.0.1` einen lokalen Server starten und `http://127.0.0.1:3000/` öffnen.

- **Ich bruuche en Apéro** setzt das Signal für zwei Stunden und lässt die Gläser anstossen. Über den gleichen Knopf nimmst du das Signal zurück.
- Über die Profilbilder unter dem Knopf oder im Menü unter **Unser Apéro** siehst du die Zeitleiste. Ziehe **Jetzt**, um die Zusagen zu einem bestimmten Zeitpunkt zu prüfen. Schraffierte Bereiche markieren die Anreise.
- Unter **Mein Profil** kannst du den Namen und den Treffpunkt ändern oder eine andere Dauer und Ankunft wählen. Unter **Nachbarn** kannst du Personen hinzufügen und deren Zusagen simulieren.
- In **Unser Apéro** lost **Neu würfeln** die Aufgaben aus. Mit **Blitz-Apéro** startest du eine Runde und legst einen Eintrag in der Statistik an. **Beenden** hebt die Zusagen auf.
- Über den Ortsnamen wechselst du die Region. In einer selbst erstellten Region startest du mit deinem eigenen Profil.
- **Zurücksetzen** ersetzt deine Änderungen durch die Beispieldaten.

## Daten und Bereitstellung

Alle Änderungen liegen ausschliesslich im lokalen Browserspeicher des jeweiligen Ursprungs. Ein anderer Browser oder eine andere Domain hat eigene Daten. Es gibt keinen Server für Profile, keine Push-Nachrichten und keine Synchronisation zwischen Geräten. Nutze Beispieldaten und trage keine vertraulichen Informationen ein.

Der Ordner lässt sich unverändert unter `/apero/` einer statischen GitHub-Pages-Website ablegen. Es ist kein Build erforderlich. Die Lizenzen der eingebundenen Bibliotheken und Schriften stehen in `assets/Lizenzen.txt`.

## Interaktives Panorama

Bewege die Maus über die Szene oder ziehe auf einem Touchscreen horizontal über die Gläser. Ein Klick oder ein Tipp auf die Gläser spielt die Szene ohne Statusänderung ab. Mit Tab und der Eingabetaste kannst du dieselbe Animation starten.

Die Szene dauert 4,2 Sekunden. Die Lautsprechertaste schaltet den Ton ein und startet die Szene, sofern sie gerade ruht. Beim Laden ist der Ton ausgeschaltet.

`scene.js` steuert die Kamerafahrt und die zeitversetzte Bewegung der beiden Gläser. `assets/spritz.js` berechnet in WebGL 2 die Strahlen durch die Glaswände, den Spritz, die abgerundeten Eiswürfel und die Orangenscheiben. Gedämpfte Schwingungen modellieren die Reaktion auf das Anstossen und das Abstellen. Für die Seeoberfläche und die Kondenswassertropfen kommen in Blender erzeugte Normalentexturen zum Einsatz. Seepanorama, Orangenscheiben und die Lichtreflexe im Getränk verwenden KI-generierte Texturen. Glas-, Eis- und Tischgeräusche sind synthetisch erzeugt.

Bei langsamer oder fehlender Grafikbeschleunigung zeigt die App 25 vorberechnete Blickwinkel für die Maus- und Touchsteuerung. Beim Anstossen spielt sie die gleiche Shader-Szene als MP4 mit 30 Bildern pro Sekunde ab. Hoch- und Querformat haben je einen eigenen Hintergrund und einen eigenen Kameraverlauf. Die Einstellung für reduzierte Bewegung deaktiviert die automatische Bewegung im Ruhezustand.
