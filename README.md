# Tripline Fleet Analytics

Tripline is a React dashboard for the NYC TLC yellow and green taxi data in the local lakehouse.

## Screenshots

### Dashboard overview

![Tripline dashboard showing summary metrics, hourly pickup demand, cross-borough routes on the taxi-zone map, fare revenue, and top pickup zones](docs/screenshots/dashboard.png)

### Borough flows

![Borough flows chart showing trip volumes between pickup and drop-off boroughs](docs/screenshots/borough-flows.png)

### Top routes

![Top routes table ranking pickup and drop-off taxi zone pairs by trip count](docs/screenshots/top-routes.png)

## Run

Start the neighboring `lakehouse-catalog` stack and load `analytics.tlc_trips` and `analytics.tlc_taxi_zones` as described in its mobility analytics setup. The dashboard uses the stack's existing read-only DataFusion catalog credentials and Docker network.

```sh
npm ci
npm run build
docker compose up -d dashboard
```

Open [Tripline](http://127.0.0.1:4173). For frontend development, keep the dashboard container running and use `npm run dev` for the Vite development server and API proxy.

## Metrics

- Pickup demand groups trips by New York local pickup hour. The pickup zone selector filters the demand chart. The pickup date range and taxi type apply across the dashboard.
- The map shows the busiest zone pair for each of the top cross-borough directions. Connections use approximate zone centers. Select a taxi zone on the map to filter the hourly pickup chart. The borough view aggregates every trip direction, and the routes view ranks named taxi-zone pairs.
- Fare revenue sums reported fare amounts by payment type. Total charges include the other passenger charges recorded by TLC. The revenue ring shows shares of positive amounts, and the displayed totals include signed adjustments.

The map bundles simplified [NYC TLC taxi-zone boundaries](https://data.cityofnewyork.us/Transportation/NYC-Taxi-Zones/8meu-9t5y) and a dark regional basemap rendered from the [Protomaps OpenStreetMap archive](https://source.coop/protomaps/openstreetmap/v4.pmtiles). Basemap data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
