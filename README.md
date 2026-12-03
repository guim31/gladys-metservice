# MetService for Gladys Assistant

The official weather of **New Zealand** in [Gladys Assistant](https://gladysassistant.com): the
hourly forecast of **MetService** for up to five towns, through the
[MetService Point Forecast API](https://forecast-docs.metoceanapi.com/docs/) (run by MetOcean
Solutions, a MetService company).

> **Developed without an API key: feedback welcome.** The integration follows the API
> documentation; the live service was only reached for what needs no key (the endpoint and the
> refused key). Please report the first real runs in the
> [issues](https://github.com/guim31/gladys-metservice/issues).

Not affiliated with MetService nor with MetOcean.

## Features

- **One device per town**, among the 43 towns and cities MetService publishes a local forecast for
  (Kaitaia to Invercargill), five at most.
- For the **hour in progress**: temperature, feels-like temperature (apparent temperature), humidity,
  sea-level pressure, wind speed, gusts and direction, precipitation rate and conditions (fine,
  partly cloudy, cloudy, showers, rain, heavy rain, snow).
- **Today's and tomorrow's** minimum and maximum (New Zealand days).
- Scene trigger **Rain expected**: rain (0.5 mm/h or more) within the next 3 hours, once per rainy
  spell.
- Scene action **Get the MetService forecast**: today's or tomorrow's summary (sentence, min, max,
  rain, gusts) as scene variables.
- Dashboard widget **MetService forecast**: live values, the coming hours, today and tomorrow.
- Texts in English, French, German and Spanish. Read-only.

One request per town brings the hourly forecast from midnight today to midnight after tomorrow:
between requests the values move on every hour by themselves, so a long interval (2 hours by
default) costs few API units and loses little.

## Requirements

- Gladys Assistant 5.3.0 or later.
- A MetService Point Forecast API key from [console.metoceanapi.com](https://console.metoceanapi.com/).
  The free plan is for non-commercial use and includes a monthly amount of API units; each request
  costs 8 units per town (2,880 units a month per town at the default 2-hour interval).
- Internet access to `forecast-v2.metoceanapi.com`.

Why not the JSON behind metservice.com? It states that it "may only be used with explicit
permission from MetService NZ": this integration only uses the official API.

## Installation

1. In Gladys, open **Integrations**, find **MetService** in the catalog and install it (or
   **Integrations → Install from GitHub** with `https://github.com/guim31/gladys-metservice`).
2. In **Configuration**, paste the API key, pick the towns, then save. _Test the connection_ shows
   the current weather of the first town and the monthly API units of the configuration.
3. Open the **Discovery** tab and add the towns' devices.

The user guide is in [`docs/en.md`](docs/en.md) (also [`fr`](docs/fr.md), [`de`](docs/de.md),
[`es`](docs/es.md)); Gladys links it from the Configuration screen.

## Limits

- Model forecasts, not station observations; no MetService severe weather warnings (the API does
  not carry them).
- Conditions are derived from precipitation and cloud cover: no thunderstorm, fog or hail.
- 43 towns, five at most; no free coordinates.
- Developed and tested without an API key (see above): the test answers follow the documented
  format, and the units are converted from what each answer declares.

## Development

Node.js 22+, ESM, no build step. The only runtime dependency is
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js).

```bash
npm install
npm test              # node --test, on the SDK's fake Gladys and a fake Point Forecast API
npm run lint
npm run format:check
npx github:GladysAssistant/integration-store .   # store validator
```

```
index.js                SDK wiring (src/app.js registers the handlers)
src/app.js              towns, refresh tick, errors, states, trigger, widget, actions
src/config.js           defaults, normalization, towns
src/towns.js            the 43 MetService towns and their coordinates
src/metocean.js         Point Forecast API client (errors without the key)
src/model.js            raw answer -> hourly series; current hour, days, rain window
src/device.js           one device per town, its features and states
src/rain.js             "Rain expected" scene trigger
src/widgets.js          "MetService forecast" dashboard widget
src/i18n.js             every text, in en / fr / de / es
src/store.js            last forecasts and rain state, under /data
test/fixtures/metocean/ answers in the documented format; real 401 bodies
```

`test/gladys-rules.test.js` checks every discovered device against the category/type table
extracted from the Gladys core.

Releases are made by the **Release** workflow (Actions → Release); never edit the versions by hand.
See [`CLAUDE.md`](CLAUDE.md) for the project rules.

## Credits

- [MetService](https://www.metservice.com) and [MetOcean Solutions](https://www.metocean.co.nz)
  for the forecasts and the Point Forecast API.
- [metoceanapi/forecast-api-examples](https://github.com/metoceanapi/forecast-api-examples): the
  request format, the wind vector formula and the unit handling.
- The apparent temperature formula: R. G. Steadman (1994), as published by the Australian Bureau
  of Meteorology.
- [guim31/gladys-knmi](https://github.com/guim31/gladys-knmi): the structure of this integration.
- Cover: the official MetService logo (from [metservice.com](https://www.metservice.com), file
  published on Wikipedia), in white on the brand's navy.

## Disclaimer

This project is not affiliated with, endorsed or sponsored by MetService or MetOcean Solutions.
"MetService" and its logo are trademarks of the Meteorological Service of New Zealand Limited, used
here only to name the data source.

## License

Apache-2.0
