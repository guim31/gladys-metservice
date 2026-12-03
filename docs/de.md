# MetService

Das offizielle Wetter **Neuseelands** in Gladys: die stündliche Vorhersage von **MetService** für
die Orte, die du verfolgst, gelesen über die **MetService Point Forecast API** (betrieben von
MetOcean Solutions, einem Unternehmen von MetService). Für alle mit einem Haus, einem Bach oder
Familie in Neuseeland.

> **Ohne API-Schlüssel entwickelt: Rückmeldungen willkommen.** Die Integration folgt der
> Dokumentation der API und wurde gegen den echten Dienst getestet, soweit kein Schlüssel nötig
> ist (die Adresse, der abgelehnte Schlüssel), nicht mit einer echten Vorhersage. Melde, was
> funktioniert und was nicht, in den [Issues](https://github.com/guim31/gladys-metservice/issues).

Diese Integration hat keine Verbindung zu MetService oder MetOcean.

## Überblick

- **Ein Gerät pro Ort**: bis zu fünf der 43 Orte, für die MetService eine lokale Vorhersage
  veröffentlicht, von Kaitaia bis Invercargill.
- Jedes Gerät zeigt für die **laufende Stunde**: Temperatur, gefühlte Temperatur,
  Luftfeuchtigkeit, Luftdruck, Windgeschwindigkeit, Böen und Windrichtung, Niederschlag (mm/h) und
  die Wetterlage (schön, teilweise bewölkt, Regen…); dazu **Tiefst- und Höchstwert von heute und
  morgen**.
- Ein **Szenen-Auslöser** _Regen erwartet_: In den nächsten 3 Stunden ist Regen vorhergesagt.
- Eine **Szenen-Aktion** _MetService-Vorhersage abrufen_: die Vorhersage für heute oder morgen als
  Szenen-Variablen, bereit für eine Nachricht.
- Ein **Widget** _MetService-Vorhersage_: aktuelle Werte, kommende Stunden, heute und morgen.
- Nur lesend: Es lässt sich nichts steuern.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (Länder des Katalogs; Widgets und Szenen-Karten seit
  5.1.0).
- Ein **Schlüssel für die MetService Point Forecast API**: Lege ein Konto auf
  [console.metoceanapi.com](https://console.metoceanapi.com/) an und kopiere den Schlüssel unter
  _Usage & keys_. Der kostenlose Tarif ist für **nicht kommerzielle Nutzung** und enthält monatlich
  eine Menge API-Einheiten; prüfe sie in der Konsole und lege dort ein Nutzungslimit fest, damit nie
  etwas berechnet wird.
- Internetzugang für Gladys (die Integration ruft `forecast-v2.metoceanapi.com` auf).

Warum nicht die Vorhersagen der Website metservice.com? Deren Daten dürfen laut eigenem Hinweis
„nur mit ausdrücklicher Erlaubnis von MetService“ verwendet werden: Die Integration nutzt
stattdessen die offizielle API.

## Konfiguration

Öffne **Integrationen → MetService → Konfiguration**.

### API-Schlüssel

Füge den Schlüssel aus der Konsole ein. Er bleibt in der Konfiguration von Gladys: Er wird nie in
die Protokolle oder unter `/data` geschrieben.

### Orte

Wähle die Orte, die du verfolgen willst, höchstens fünf: Jeder wird ein Gerät in der **Erkennung**.
Die Vorhersage wird für das Ortszentrum abgefragt (auf etwa 1 km gerundet).

### Aktualisierung und API-Einheiten

Jede Anfrage kostet **8 API-Einheiten pro Ort** (8 Wettervariablen), egal wie viele Stunden sie
liefert. Eine Anfrage bringt die Stundenvorhersage von heute Mitternacht bis übermorgen
Mitternacht (neuseeländische Zeit); zwischen zwei Anfragen laufen die Werte jede Stunde von selbst
weiter. Ein langes Intervall kostet also wenig und verliert wenig:

| Intervall | Einheiten pro Monat, pro Ort |
| --------- | ---------------------------- |
| 15 Min.   | 23.040                       |
| 30 Min.   | 11.520                       |
| 1 Stunde  | 5.760                        |
| 2 Stunden | 2.880 (Standard)             |
| 3 Stunden | 1.920                        |
| 6 Stunden | 960                          |

Die Schaltfläche _Verbindung testen_ zeigt die Schätzung für deine Konfiguration. Die
Vorhersagemodelle hinter der API werden einige Male am Tag aktualisiert: Unter einer Stunde ist
der Gewinn gering.

### Sprache

Die Sprache der Funktionsnamen neuer Geräte (bei ihrer Erstellung festgelegt), der Wetterlage und
der Texte der Szenen-Aktion. Standardmäßig Französisch.

## Geräte

| Funktion                      | Typ                   | Einheit |
| ----------------------------- | --------------------- | ------- |
| Temperatur                    | Temperatur            | °C      |
| Gefühlte Temperatur           | Temperatur            | °C      |
| Luftfeuchtigkeit              | Luftfeuchtigkeit      | %       |
| Luftdruck (Meereshöhe)        | Druck                 | hPa     |
| Windgeschwindigkeit, Windböen | Geschwindigkeit       | km/h    |
| Windrichtung (woher er kommt) | Winkel                | °       |
| Niederschlag                  | Niederschlag          | mm/h    |
| Wetterlage                    | Text                  |         |
| Tiefst- / Höchstwert heute    | Temperatur (min, max) | °C      |
| Tiefst- / Höchstwert morgen   | Temperatur (min, max) | °C      |

Alle Werte sind Modellvorhersagen für die laufende Stunde, keine Stationsmessungen. Die gefühlte
Temperatur ist die scheinbare Temperatur (Steadman), aus Temperatur, Luftfeuchtigkeit und Wind.
Die Wetterlage ergibt sich aus Niederschlagsintensität und Bewölkung.

## Widget

Füge das Widget **MetService-Vorhersage** einem Dashboard hinzu und wähle einen Ort. Es zeigt die
Wetterlage, die Temperatur, die gefühlte Temperatur, den Wind und den Regen, dann die kommenden
Stunden (alle 3 Stunden) sowie heute und morgen (min / max, Regen, stärkste Böe). Die beiden
letzten Blöcke lassen sich in den Widget-Einstellungen ausblenden. Das Anzeigen des Widgets kostet
keine Anfrage.

## Szenen-Auslöser

**Regen erwartet** löst einmal aus, wenn die Vorhersage nach einer trockenen Vorhersage Regen
(ab 0,5 mm/h) in den nächsten 3 Stunden zeigt; erneut erst nach einer trockenen Phase. Filter: der
Ort. Variablen: `town`, `starts_at` (ISO-Datum), `minutes` (bis zum Regen), `rate` (stärkste
Intensität, mm/h), `horizon_hours`. Er wird jede Minute anhand der schon erhaltenen Vorhersage
ausgewertet.

## Szenen-Aktion

**MetService-Vorhersage abrufen** (Ort, heute oder morgen) liefert für die folgenden Aktionen:
`summary` (ein fertiger Satz in der konfigurierten Sprache), `conditions`, `min`, `max` (°C),
`rain` (mm über den Tag) und `gust` (km/h). Die Aktion liest die schon erhaltene Vorhersage: keine
Anfrage. Beispiel: Jeden Morgen um 7:00 _MetService-Vorhersage abrufen_ für heute, dann `summary`
per Telegram senden.

## Szenen-Beispiele

- _Regen erwartet_ in Auckland → Benachrichtigung „Regen in {{minutes}} Min.: Wäsche reinholen“.
- Jeden Abend _MetService-Vorhersage abrufen_ für morgen → wenn `min` unter 3 liegt, vor Frost
  warnen.
- Wenn die _Windböen_ 90 km/h übersteigen → Markise einfahren.

## Fehlerbehebung

- **„MetService hat den API-Schlüssel abgelehnt“**: Prüfe den Schlüssel in der Konsole (ohne
  Leerzeichen) und ob er aktiv ist.
- **„MetService hat die Anfrage abgelehnt“** (HTTP 402/403): Der Tarif des Schlüssels oder sein
  Nutzungslimit erlaubt es nicht; prüfe _Usage & keys_ in der Konsole.
- **„Zu viele MetService-Anfragen“** (HTTP 429): Alle Anfragen pausieren eine Stunde.
- **„MetService antwortet nicht“**: Die Vorhersagen gehen weiter, sobald es wieder antwortet;
  inzwischen laufen die schon erhaltenen Werte weiter, bis übermorgen Mitternacht.
- Kein Wert auf einem Gerät: Füge es zuerst in der **Erkennung** hinzu; die Werte kommen sofort.
- Protokolle: **Integrationen → MetService → Protokolle**; `LOG_LEVEL=debug` zeigt jede Anfrage.

## Grenzen

- Nur Vorhersagen: Die Integration liest keine Messwerte der MetService-Wetterstationen.
- Keine Unwetterwarnungen von MetService: Die Point Forecast API liefert sie nicht.
- Die Wetterlage wird aus Regen und Bewölkung berechnet: kein Gewitter, kein Nebel, kein Hagel.
- 43 Orte, höchstens fünf: keine freien Koordinaten.
- Ohne API-Schlüssel entwickelt (siehe oben): Die Einheiten jeder Variable werden nach der Angabe
  der API in ihrer Antwort umgerechnet; eine unbekannte Einheit wird übersprungen und
  protokolliert, nie falsch veröffentlicht.
