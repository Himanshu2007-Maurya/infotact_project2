import { calculateAcreageSummary } from "./utils/acreage";
import { useEffect, useMemo, useState } from "react";
import { api } from "./services/api";
import DeckGL from "@deck.gl/react";
import { ScatterplotLayer } from "@deck.gl/layers";
import { HeatmapLayer } from "@deck.gl/aggregation-layers";
import { Map } from "react-map-gl/maplibre";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";

setWorkerUrl(workerUrl);

const INITIAL_VIEW_STATE = {
  longitude: 75.85,
  latitude: 30.90,
  zoom: 10,
  pitch: 0,
  bearing: 0,
};

const DARK_MAP_STYLE =
  "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

const riskColors = {
  Low: [34, 197, 94],
  Moderate: [245, 158, 11],
  High: [239, 68, 68],
};

function FarmMap() {
  // Map view and existing controls
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  const [visibleRisks, setVisibleRisks] = useState({
    Low: true,
    Moderate: true,
    High: true,
  });
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [selectedFarm, setSelectedFarm] = useState(null);
  // Day 15: Prediction API states
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [predictionError, setPredictionError] = useState("");

  // Backend API states
  const [farmLocations, setFarmLocations] = useState([]);
  const [farmsLoading, setFarmsLoading] = useState(true);
  const [farmsError, setFarmsError] = useState("");

  // Load farm locations from backend API
  useEffect(() => {
    let isMounted = true;

    const loadFarms = async () => {
      try {
        setFarmsLoading(true);
        setFarmsError("");

        const response = await api.farms();

        if (isMounted) {
          const formattedFarms = (response.farms || []).map((farm) => ({
            ...farm,
            coordinates: [
              Number(farm.longitude),
              Number(farm.latitude),
            ],
            color: riskColors[farm.risk] || [150, 150, 150],
            intensity: Number(farm.intensity ?? 0.5),
          }));

          setFarmLocations(formattedFarms);
        }
      } catch (error) {
        if (isMounted) {
          setFarmsError(error.message);
          console.error("Farm API Error:", error);
        }
      } finally {
        if (isMounted) {
          setFarmsLoading(false);
        }
      }
    };

    loadFarms();

    return () => {
      isMounted = false;
    };
  }, []);

  // Filter farms according to selected risk categories
  const visibleFarms = useMemo(
    () =>
      farmLocations.filter((farm) => visibleRisks[farm.risk]),
    [farmLocations, visibleRisks]
  );
    // Day 16: Calculate acreage and risk-wise area summaries
  const acreageSummary = useMemo(
    () => calculateAcreageSummary(farmLocations),
    [farmLocations]
  );

  const formatAcres = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });

  // Risk filter controls
  const toggleRisk = (risk) => {
    setVisibleRisks((previous) => ({
      ...previous,
      [risk]: !previous[risk],
    }));

    if (selectedFarm?.risk === risk) {
      setSelectedFarm(null);
    }
  };
  // Day 15: Run prediction for the selected farm
const runFarmPrediction = async () => {
  if (!selectedFarm) return;

  try {
    setPredictionLoading(true);
    setPredictionError("");
    setPredictionResult(null);

    const response = await api.createPrediction({
      farm_id: String(selectedFarm.id || selectedFarm.name),
      input_type: "hyperspectral_patch",
      note: "Prediction requested from TerraSpectra FarmMap",
    });

    setPredictionResult(response);
  } catch (error) {
    console.error("Prediction API Error:", error);

    const errorDetails = error.payload?.detail;

    setPredictionError(
      errorDetails?.message || error.message || "Prediction request failed."
    );

    setPredictionResult(errorDetails || null);
  } finally {
    setPredictionLoading(false);
  }
};

  // Deck.gl map layers
  const layers = useMemo(() => {
    const mapLayers = [];

    if (showHeatmap) {
      mapLayers.push(
        new HeatmapLayer({
          id: "farm-risk-heatmap",
          data: visibleFarms,
          getPosition: (farm) => farm.coordinates,
          getWeight: (farm) => farm.intensity,
          radiusPixels: 65,
          intensity: 1,
          threshold: 0.03,
          opacity: 0.45,
        })
      );
    }

    mapLayers.push(
      new ScatterplotLayer({
        id: "farm-markers",
        data: visibleFarms,
        getPosition: (farm) => farm.coordinates,
        getFillColor: (farm) => farm.color,
        getRadius: 350,
        radiusMinPixels: 9,
        radiusMaxPixels: 20,
        pickable: true,
        stroked: true,
        getLineColor: [235, 248, 239, 230],
        lineWidthMinPixels: 2,
      })
    );

    return mapLayers;
  }, [visibleFarms, showHeatmap]);

  // Zoom controls
  const zoomIn = () =>
    setViewState((previous) => ({
      ...previous,
      zoom: Math.min(previous.zoom + 1, 18),
    }));

  const zoomOut = () =>
    setViewState((previous) => ({
      ...previous,
      zoom: Math.max(previous.zoom - 1, 2),
    }));

  const resetView = () => {
    setViewState({ ...INITIAL_VIEW_STATE });
    setSelectedFarm(null);
  };

  // Select farm marker
  const handleMapClick = (info) => {
    setSelectedFarm(info?.object || null);
  };

  return (
    <div className="farm-map-widget">

      {/* API loading and error messages */}
      {farmsLoading && (
        <p className="sample-data-warning">
          Loading farm locations...
        </p>
      )}

      {farmsError && (
        <p className="sample-data-warning">
          Farm API Error: {farmsError}
        </p>
      )}

      {!farmsLoading && !farmsError && farmLocations.length === 0 && (
        <p className="sample-data-warning">
          No farm locations available from the backend.
        </p>
      )}
            {/* Day 16: Acreage and risk-wise area summary */}
      <section
        className="acreage-summary-section"
        style={{
          margin: "20px 0",
          padding: "18px",
          borderRadius: "14px",
          background: "rgba(20, 35, 30, 0.75)",
          border: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <div style={{ marginBottom: "16px" }}>
          <h3 style={{ margin: "0 0 6px" }}>
            Farm Acreage & Risk Summary
          </h3>

          <p style={{ margin: 0, fontSize: "13px", opacity: 0.75 }}>
            Area calculations from available farm acreage or spatial geometry.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "12px",
          }}
        >
          <div className="acreage-summary-card">
            <span>Total Known Area</span>
            <strong>{formatAcres(acreageSummary.totalAcres)} acres</strong>
          </div>

          <div className="acreage-summary-card">
            <span>Low Risk Area</span>
            <strong>{formatAcres(acreageSummary.risk.Low.acres)} acres</strong>
            <small>{acreageSummary.risk.Low.percentage.toFixed(1)}%</small>
          </div>

          <div className="acreage-summary-card">
            <span>Moderate Risk Area</span>
            <strong>
              {formatAcres(acreageSummary.risk.Moderate.acres)} acres
            </strong>
            <small>
              {acreageSummary.risk.Moderate.percentage.toFixed(1)}%
            </small>
          </div>

          <div className="acreage-summary-card">
            <span>High Risk Area</span>
            <strong>{formatAcres(acreageSummary.risk.High.acres)} acres</strong>
            <small>{acreageSummary.risk.High.percentage.toFixed(1)}%</small>
          </div>
        </div>

        <p style={{ margin: "14px 0 0", fontSize: "12px", opacity: 0.8 }}>
          Farms with known area: {acreageSummary.knownAreaFarms}
          {" · "}
          Farms with unavailable area: {acreageSummary.unknownAreaFarms}
        </p>

        {acreageSummary.dataStatus === "illustrative" && (
          <p className="sample-data-warning">
            These acreage figures use illustrative data, not verified field measurements.
          </p>
        )}

        {acreageSummary.dataStatus === "unavailable" && (
          <p className="sample-data-warning">
            Acreage data unavailable. Actual farm area or valid polygon geometry is required.
          </p>
        )}

        {acreageSummary.dataStatus === "mixed" && (
          <p className="sample-data-warning">
            Summary contains both illustrative and non-illustrative records.
          </p>
        )}
      </section>

      {/* Existing map layer controls */}
      <div className="map-layer-panel">
        <div className="map-panel-heading">
          <strong>Map Layers</strong>
          <span>Layer Controls</span>
        </div>

        <label className="map-layer-option">
          <input
            type="checkbox"
            checked={visibleRisks.Low}
            onChange={() => toggleRisk("Low")}
          />
          <span className="risk-dot low-dot"></span>
          Low Risk
        </label>

        <label className="map-layer-option">
          <input
            type="checkbox"
            checked={visibleRisks.Moderate}
            onChange={() => toggleRisk("Moderate")}
          />
          <span className="risk-dot moderate-dot"></span>
          Moderate Risk
        </label>

        <label className="map-layer-option">
          <input
            type="checkbox"
            checked={visibleRisks.High}
            onChange={() => toggleRisk("High")}
          />
          <span className="risk-dot high-dot"></span>
          High Risk
        </label>

        <div className="map-panel-divider"></div>

        <label className="map-layer-option heatmap-option">
          <input
            type="checkbox"
            checked={showHeatmap}
            onChange={(event) =>
              setShowHeatmap(event.target.checked)
            }
          />
          <span>🌡️</span>
          Heatmap Overlay
        </label>
      </div>

      {/* Existing MapLibre and Deck.gl map */}
      <div className="farm-map-container">
        <DeckGL
          viewState={viewState}
          controller={true}
          layers={layers}
          onViewStateChange={({ viewState: nextViewState }) =>
            setViewState(nextViewState)
          }
          onClick={handleMapClick}
          getCursor={({ isHovering }) =>
            isHovering ? "pointer" : "grab"
          }
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
          }}
        >
          <Map
            mapStyle={DARK_MAP_STYLE}
            reuseMaps
            style={{
              width: "100%",
              height: "100%",
            }}
            attributionControl
          />
        </DeckGL>

        {/* Existing zoom and reset controls */}
        <div className="map-controls">
          <button
            type="button"
            onClick={zoomIn}
            title="Zoom In"
            aria-label="Zoom in"
          >
            +
          </button>

          <button
            type="button"
            onClick={zoomOut}
            title="Zoom Out"
            aria-label="Zoom out"
          >
            −
          </button>

          <button
            type="button"
            onClick={resetView}
            title="Reset Map View"
            aria-label="Reset map view"
          >
            ⌂
          </button>
        </div>

        <div className="map-coordinates">
          Zoom: {viewState.zoom.toFixed(1)}x
        </div>

        {showHeatmap && (
          <div className="heatmap-label">
            Heatmap Overlay · Illustrative Data
          </div>
        )}

        {/* Existing selected farm information panel */}
        {selectedFarm && (
          <div className="farm-info-panel">
            <button
              type="button"
              className="farm-info-close"
              onClick={() => setSelectedFarm(null)}
              title="Close farm information"
              aria-label="Close farm information"
            >
              ×
            </button>

            <span className="section-tag">SELECTED FARM</span>
            <div className="prediction-action">
  <button
    type="button"
    onClick={runFarmPrediction}
    disabled={predictionLoading}
  >
    {predictionLoading ? "Checking..." : "Run Prediction"}
  </button>
</div>

            <h4>{selectedFarm.name}</h4>

            <p>
              <strong>Risk Level:</strong>{" "}
              <span
                className={`risk-text ${selectedFarm.risk.toLowerCase()}`}
              >
                {selectedFarm.risk}
              </span>
            </p>

            <p>
              <strong>Longitude:</strong>{" "}
              {selectedFarm.coordinates[0].toFixed(4)}
            </p>

            <p>
              <strong>Latitude:</strong>{" "}
              {selectedFarm.coordinates[1].toFixed(4)}
            </p>

            <p className="farm-info-note">
              Farm information from backend illustrative records.
            </p>
            {/* Day 15: Prediction API result */}
{predictionError && (
  <div className="prediction-status">
    <strong>Prediction Unavailable</strong>
    <p>{predictionError}</p>

    {predictionResult?.code && (
      <p>
        <strong>Error Code:</strong> {predictionResult.code}
      </p>
    )}

    {predictionResult?.next_step && (
      <p>
        <strong>Next Step:</strong> {predictionResult.next_step}
      </p>
    )}
  </div>
)}

{predictionResult && !predictionError && (
  <div className="prediction-status">
    <strong>Prediction API Response</strong>
    <p>{predictionResult.message}</p>
    <p>
      <strong>Model Status:</strong>{" "}
      {predictionResult.model_status}
    </p>
  </div>
)}
          </div>
        )}
      </div>

      {/* Existing risk legend */}
      <div className="map-legend day8-map-legend">
        <span>
          <i className="legend-dot low-dot"></i>
          Low Risk
        </span>

        <span>
          <i className="legend-dot moderate-dot"></i>
          Moderate Risk
        </span>

        <span>
          <i className="legend-dot high-dot"></i>
          High Risk
        </span>
      </div>

      <p className="sample-data-warning">
        Farm locations and risk levels are illustrative backend
        records, not actual disease predictions.
      </p>
    </div>
  );
}

export default FarmMap;
