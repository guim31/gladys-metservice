# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-03

### Added

- MetService weather for New Zealand towns, through the MetService Point Forecast API (API key,
  free plan for non-commercial use): one device per town, up to five of the 43 MetService towns.
- For the hour in progress: temperature, feels-like temperature, humidity, air pressure, wind
  speed, gusts and direction, precipitation and conditions; today's and tomorrow's minimum and
  maximum.
- One request brings two days of hourly forecast: the values move on by themselves between two
  requests, so a 2-hour interval (default) costs 2,880 API units a month per town.
- Scene trigger "Rain expected": rain within the next 3 hours, once per rainy spell.
- Scene action "Get the MetService forecast": today's or tomorrow's forecast as scene variables,
  with a ready sentence.
- Dashboard widget "MetService forecast": live values, the coming hours, today and tomorrow, each
  optional block can be hidden.
- "Test the connection" action, with the monthly API units of the configuration.
- Texts in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-metservice/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-metservice/releases/tag/v1.0.0
