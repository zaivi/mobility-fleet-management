import json
import logging
import mimetypes
import os
import re
from collections import Counter
from datetime import date
from decimal import Decimal
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import BoundedSemaphore
from urllib.parse import parse_qs, urlsplit

from datafusion import SessionContext
from datafusion.catalog import Schema
from pyiceberg.catalog import load_catalog
from pyiceberg_core.datafusion import IcebergDataFusionTable

mimetypes.add_type("image/webp", ".webp")

WEB = Path(__file__).with_name("dist")
TRIPS = "analytics.tlc_trips"
ZONES = "analytics.tlc_taxi_zones"
VALID_TRIPS = "pickup_in_source_month AND valid_trip_interval"
PAYMENTS = {
    0: "Flex fare", 1: "Credit card", 2: "Cash", 3: "No charge",
    4: "Dispute", 5: "Unknown", 6: "Voided", None: "Unreported",
}
QUERY_SLOTS = BoundedSemaphore(2)


def connect(*tables):
    uri = os.environ["POLARIS_URI"]
    credentials = json.loads(Path("/credentials/polaris.json").read_text())
    storage = {
        "s3.endpoint": os.environ["MINIO_CLIENT_ENDPOINT"],
        "s3.region": "us-east-1",
        "s3.path-style-access": "true",
        "s3.access-key-id": "lakehouse-datafusion",
        "s3.secret-access-key": Path("/credentials/minio.key").read_text().strip(),
    }
    catalog = load_catalog(
        "lakehouse",
        type="rest",
        uri=uri,
        warehouse="lakehouse",
        credential=f"{credentials['clientId']}:{credentials['clientSecret']}",
        scope="PRINCIPAL_ROLE:ALL",
        **{
            "oauth2-server-uri": f"{uri}/v1/oauth/tokens",
            "header.X-Iceberg-Access-Delegation": "",
        },
    )
    context = SessionContext()
    context.catalog().register_schema("analytics", Schema.memory_schema())
    for identifier in tables:
        names = tuple(identifier.split("."))
        table = catalog.load_table(names)
        context.register_table(identifier, IcebergDataFusionTable(
            identifier=names, metadata_location=table.metadata_location,
            file_io_properties=storage,
        ))
    return context


def coverage():
    context = connect(TRIPS)
    return context.sql(f"""
        SELECT MIN(CAST(pickup_at_local AS DATE)) AS first_date,
               MAX(CAST(pickup_at_local AS DATE)) AS last_date
        FROM {TRIPS} WHERE {VALID_TRIPS}
    """).to_pylist()[0]


def parse_filters(query):
    fields = parse_qs(query, keep_blank_values=True)
    if set(fields) != {"start", "end", "service"} or any(len(values) != 1 for values in fields.values()):
        raise ValueError("Supply one start date, end date, and taxi type.")

    start, end, service = (fields[key][0] for key in ("start", "end", "service"))
    if any(re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", day) is None for day in (start, end)):
        raise ValueError("Dates must use YYYY-MM-DD.")
    try:
        start, end = date.fromisoformat(start), date.fromisoformat(end)
    except ValueError as error:
        raise ValueError("Enter valid calendar dates.") from error
    if start > end:
        raise ValueError("The start date must be on or before the end date.")
    if service not in {"all", "yellow", "green"}:
        raise ValueError("Choose all taxis, yellow taxis, or green taxis.")
    return start, end, service


def metrics(start, end, service):
    context = connect(TRIPS, ZONES)
    # Values reaching these literals are date objects and a fixed service code.
    where = f"""
        {VALID_TRIPS}
        AND source_month BETWEEN DATE '{start.replace(day=1)}' AND DATE '{end.replace(day=1)}'
        AND pickup_at_local >= CAST(DATE '{start}' AS TIMESTAMP)
        AND pickup_at_local < CAST(DATE '{end}' AS TIMESTAMP) + INTERVAL '1 day'
    """
    if service != "all":
        where += f" AND service_type = '{service}'"

    zones = context.sql(f"SELECT zone_id, zone_name, borough FROM {ZONES}").to_pylist()
    zone_names = {row["zone_id"]: row["zone_name"] for row in zones}
    zone_boroughs = {
        row["zone_id"]: {"EWR": "Newark Airport", "N/A": "Unspecified"}.get(row["borough"], row["borough"])
        for row in zones
    }

    def zone_name(zone_id):
        return zone_names.get(zone_id, "Unspecified zone" if zone_id is None else f"Zone {zone_id}")

    hourly = context.sql(f"""
        SELECT pickup_zone_id AS zone_id, EXTRACT(HOUR FROM pickup_at_local)::INT AS hour,
               COUNT(*) AS trips
        FROM {TRIPS} WHERE {where}
        GROUP BY 1, 2
    """).to_pylist()
    tallies = {}
    all_hours = [0] * 24
    for row in hourly:
        counts = tallies.setdefault(row["zone_id"], [0] * 24)
        counts[row["hour"]] = row["trips"]
        all_hours[row["hour"]] += row["trips"]
    demand = [
        {"zone_id": zone_id, "name": zone_name(zone_id), "hours": counts, "trips": sum(counts)}
        for zone_id, counts in tallies.items()
    ]
    demand.sort(key=lambda row: (-row["trips"], row["name"], row["zone_id"] or 0))

    zone_pairs = context.sql(f"""
        SELECT pickup_zone_id, dropoff_zone_id, COUNT(*) AS trips
        FROM {TRIPS} WHERE {where}
        GROUP BY 1, 2
        ORDER BY trips DESC, pickup_zone_id NULLS LAST, dropoff_zone_id NULLS LAST
    """).to_pylist()
    counts_by_borough = Counter()
    routes = []
    map_routes = []
    mapped_directions = set()
    for pair in zone_pairs:
        pickup_id, dropoff_id, trips = (pair[field] for field in ("pickup_zone_id", "dropoff_zone_id", "trips"))
        direction = tuple(zone_boroughs.get(zone_id, "Unspecified") for zone_id in (pickup_id, dropoff_id))
        counts_by_borough[direction] += trips
        if any(zone_id not in zone_names or zone_id in (264, 265) for zone_id in (pickup_id, dropoff_id)):
            continue
        route = {**pair, "pickup": zone_name(pickup_id), "dropoff": zone_name(dropoff_id)}
        if len(routes) < 5:
            routes.append(route)
        if len(map_routes) < 8 and direction[0] != direction[1] and direction not in mapped_directions:
            map_routes.append(route)
            mapped_directions.add(direction)

    flows = [
        {"pickup": pickup, "dropoff": dropoff, "trips": trips}
        for (pickup, dropoff), trips in sorted(counts_by_borough.items(), key=lambda item: (-item[1], item[0]))
    ]

    breakdown = context.sql(f"""
        SELECT payment_type, service_type, COUNT(*) AS trips, SUM(total_amount) AS revenue,
               SUM(fare_amount) AS fare,
               COUNT(trip_duration_seconds) AS durations, SUM(trip_duration_seconds) AS seconds
        FROM {TRIPS} WHERE {where}
        GROUP BY 1, 2
    """).to_pylist()
    payment_totals = {}
    taxi_totals = {"yellow": 0, "green": 0}
    for row in breakdown:
        payment = PAYMENTS.get(row["payment_type"], f'Code {row["payment_type"]}')
        totals = payment_totals.setdefault(payment, {"revenue": Decimal(0), "fare": Decimal(0)})
        for field in totals:
            totals[field] += row[field] or Decimal(0)
        taxi_totals[row["service_type"]] += row["trips"]
    durations = sum(row["durations"] for row in breakdown)
    return {
        "trips": sum(all_hours),
        "taxi_totals": taxi_totals,
        "revenue": float(sum(totals["revenue"] for totals in payment_totals.values())),
        "fare": float(sum(totals["fare"] for totals in payment_totals.values())),
        "avg_seconds": round(sum(row["seconds"] or 0 for row in breakdown) / durations, 2) if durations else None,
        "hours": all_hours,
        "zones": demand,
        "routes": routes,
        "map_routes": map_routes,
        "flows": flows,
        "payments": [
            {"name": name, **{field: float(value) for field, value in totals.items()}}
            for name, totals in payment_totals.items()
        ],
    }


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, mime, payload):
        self.send_response(status)
        content_type = f"{mime}; charset=utf-8" if mime.startswith("text/") or mime == "application/json" else mime
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(payload)

    def json(self, status, data):
        def encode(value):
            if isinstance(value, date):
                return value.isoformat()
            raise TypeError(f"Cannot encode {type(value).__name__}")

        self.reply(status, "application/json", json.dumps(data, default=encode, allow_nan=False).encode())

    def do_GET(self):
        url = urlsplit(self.path)
        asset = re.fullmatch(r"/assets/[a-zA-Z0-9_.-]+\.(?:js|css|webp)", url.path)
        if url.path == "/" or asset:
            path = WEB / ("index.html" if url.path == "/" else url.path[1:])
            if not path.is_file():
                self.json(HTTPStatus.NOT_FOUND, {"error": "Dashboard assets unavailable. Run npm run build."})
                return
            mime = mimetypes.guess_type(path)[0] or "application/octet-stream"
            self.reply(HTTPStatus.OK, mime, path.read_bytes())
            return
        if url.path not in {"/api/coverage", "/api/metrics"}:
            self.json(HTTPStatus.NOT_FOUND, {"error": "Page not found."})
            return
        if url.path == "/api/metrics":
            try:
                filters = parse_filters(url.query)
            except ValueError as error:
                self.json(HTTPStatus.BAD_REQUEST, {"error": str(error)})
                return
        try:
            with QUERY_SLOTS:
                result = coverage() if url.path == "/api/coverage" else metrics(*filters)
        except Exception:
            logging.exception("Lakehouse query failed")
            self.json(HTTPStatus.SERVICE_UNAVAILABLE, {"error": "The lakehouse query failed. Try again."})
            return
        self.json(HTTPStatus.OK, result)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    ThreadingHTTPServer(("0.0.0.0", 4173), Handler).serve_forever()
