
const ACRES_PER_SQUARE_METRE = 1 / 4046.8564224;

const RISK_LEVELS = ["Low", "Moderate", "High"];

// Accept only finite, non-negative acreage values.
function getFarmAreaAcres(farm) {
  const possibleValues = [
    farm?.area_acres,
    farm?.areaAcres,
    farm?.acreage,
  ];

  for (const value of possibleValues) {
    if (value === null || value === undefined || value === "") {
      continue;
    }

    const area = Number(value);

    if (Number.isFinite(area) && area >= 0) {
      return area;
    }
  }

  return null;
}

// Calculate the approximate area of a GeoJSON ring on a spherical Earth.
function getRingAreaSquareMetres(ring) {
  if (!Array.isArray(ring) || ring.length < 4) {
    return 0;
  }

  const earthRadius = 6378137;
  let total = 0;

  for (let i = 0; i < ring.length - 1; i += 1) {
    const [longitude1, latitude1] = ring[i];
    const [longitude2, latitude2] = ring[i + 1];

    if (
      !Number.isFinite(longitude1) ||
      !Number.isFinite(latitude1) ||
      !Number.isFinite(longitude2) ||
      !Number.isFinite(latitude2)
    ) {
      return 0;
    }

    const lon1 = (longitude1 * Math.PI) / 180;
    const lon2 = (longitude2 * Math.PI) / 180;
    const lat1 = (latitude1 * Math.PI) / 180;
    const lat2 = (latitude2 * Math.PI) / 180;

    total += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }

  return Math.abs((total * earthRadius * earthRadius) / 2);
}

function getGeometryAreaAcres(geometry) {
  if (!geometry?.type || !Array.isArray(geometry.coordinates)) {
    return null;
  }

  let areaSquareMetres = 0;

  if (geometry.type === "Polygon") {
    const rings = geometry.coordinates;

    if (!rings.length) return null;

    areaSquareMetres += getRingAreaSquareMetres(rings[0]);

    // Subtract interior holes.
    for (const hole of rings.slice(1)) {
      areaSquareMetres -= getRingAreaSquareMetres(hole);
    }
  } else if (geometry.type === "MultiPolygon") {
    for (const polygon of geometry.coordinates) {
      if (!Array.isArray(polygon) || !polygon.length) continue;

      areaSquareMetres += getRingAreaSquareMetres(polygon[0]);

      for (const hole of polygon.slice(1)) {
        areaSquareMetres -= getRingAreaSquareMetres(hole);
      }
    }
  } else {
    return null;
  }

  if (!Number.isFinite(areaSquareMetres) || areaSquareMetres <= 0) {
    return null;
  }

  return areaSquareMetres * ACRES_PER_SQUARE_METRE;
}

export function getFarmAcreage(farm) {
  const directArea = getFarmAreaAcres(farm);

  if (directArea !== null) {
    return directArea;
  }

  return getGeometryAreaAcres(
    farm?.geometry || farm?.spatial_geometry
  );
}

export function calculateAcreageSummary(farms = []) {
  const summary = {
    totalAcres: 0,
    knownAreaFarms: 0,
    unknownAreaFarms: 0,
    risk: {
      Low: { acres: 0, percentage: 0 },
      Moderate: { acres: 0, percentage: 0 },
      High: { acres: 0, percentage: 0 },
    },
    dataStatus: "unavailable",
  };

  if (!Array.isArray(farms) || farms.length === 0) {
    return summary;
  }

  let hasIllustrativeData = false;
  let hasNonIllustrativeData = false;

  for (const farm of farms) {
    const area = getFarmAcreage(farm);

    if (area === null) {
      summary.unknownAreaFarms += 1;
      continue;
    }

    summary.knownAreaFarms += 1;
    summary.totalAcres += area;

    const status = String(farm?.data_status || "").toLowerCase();

    if (status === "illustrative" || status === "sample") {
      hasIllustrativeData = true;
    } else {
      hasNonIllustrativeData = true;
    }

    if (RISK_LEVELS.includes(farm?.risk)) {
      summary.risk[farm.risk].acres += area;
    }
  }

  if (hasIllustrativeData && hasNonIllustrativeData) {
    summary.dataStatus = "mixed";
  } else if (hasIllustrativeData) {
    summary.dataStatus = "illustrative";
  } else if (hasNonIllustrativeData && summary.knownAreaFarms > 0) {
    summary.dataStatus = "non-illustrative";
  }

  for (const risk of RISK_LEVELS) {
    summary.risk[risk].percentage =
      summary.totalAcres > 0
        ? (summary.risk[risk].acres / summary.totalAcres) * 100
        : 0;
  }

  summary.totalAcres = Number(summary.totalAcres.toFixed(2));

  return summary;
}
