# Visitor map setup

The site renders a country-level world map in both languages. It displays a message until real statistics are available. The basemap comes from [Natural Earth 1:110m](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/). Regions absent from that basemap use label points from [Natural Earth 1:50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) when they have recorded visits.

## Collect new statistics

1. Create a [GoatCounter site](https://www.goatcounter.com/help/start), enable location statistics, and leave individual pageview storage disabled. Set the API token owner’s reporting timezone to UTC so the provider uses the same day boundaries as the map.
2. Set `visitor_analytics.site` in `_config.yml` to the GoatCounter site code. The tracker loads in production builds and counts both language versions under the same homepage path.
3. Create these repository Actions variables. Set `GOATCOUNTER_SITE` to the same site code and `GOATCOUNTER_START_DATE` to the earliest date for which the provider has data, in `YYYY-MM-DD` format.
4. Add a GoatCounter API token with **Stats** permission as the repository Actions secret `GOATCOUNTER_API_TOKEN`. The site's public JavaScript reads only the aggregate snapshot.
5. Once the workflow is on the default branch, run **Update visitor map statistics** from the Actions tab. It also runs daily and publishes `visitors.json` to the dedicated `visitor-stats` branch. The first snapshot with recorded visits will color the map.

## Use an existing aggregate dataset

Set `visitor_analytics.data_url` in `_config.yml` to a public, browser-readable JSON URL. For another origin, enable CORS on the data URL. The optional date fields use UTC calendar dates.

```json
{
  "since": "2026-01-01",
  "updated": "2026-01-31",
  "countries": {}
}
```

The `countries` object maps ISO 3166-1 alpha-2 codes to cumulative nonnegative integer visit counts. The public feed contains only country totals and dates. Historical figures require an existing dataset or a provider already collecting visits.
