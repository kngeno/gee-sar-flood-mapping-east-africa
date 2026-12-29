# SAR Flood Extent Mapping & Humanitarian Impact Assessment

**File:** `sar_flood_mapping_east_africa.js`  
**Region:** Kenya · Somalia · Uganda · Ethiopia  
**Method:** Sentinel-1 GRD change detection (UN-SPIDER 2019)

---

## Overview

Maps flood inundation extent using Sentinel-1 SAR backscatter change detection and quantifies humanitarian and agricultural impacts. Works in all weather and at night — unlike optical sensors, SAR penetrates cloud cover, making it reliable for real-time disaster response.

## SDG Alignment

| SDG | Relevance |
|-----|-----------|
| SDG 1 No Poverty | Displacement and vulnerability mapping |
| SDG 2 Zero Hunger | Affected cropland, food security risk |
| SDG 11 Sustainable Cities | Urban population exposure |
| SDG 13 Climate Action | Climate-related disaster response |
| SDG 15 Life on Land | Land degradation from inundation |

**ESG Themes:** Climate Resilience · Disaster Risk Reduction · Humanitarian Response

---

## Methodology

1. Load Sentinel-1 IW GRD collections for before and after the event
2. Apply speckle filter (focal mean, 50 m radius)
3. Compute after/before backscatter ratio
4. Apply threshold (default 1.25) → binary flood mask
5. Exclude permanent water (JRC GSW seasonality ≥ 10 months/year)
6. Remove noise (< 8 connected pixels)
7. Mask steep terrain (slope > 5°, WWF HydroSHEDS)
8. Overlay GHSL population, MODIS land cover, urban extents

---

## Parameters

| Parameter | Default | Description |
|-----------|---------|-------------|
| Polarization | VH | VH or VV — VH preferred for flood |
| Pass direction | ASCENDING | Try DESCENDING if collection is empty |
| Difference threshold | 1.25 | Ratio above which pixel is flagged as flooded |
| Speckle smoothing | 50 m | Focal mean radius |

---

## Outputs

| Output | Type | Description |
|--------|------|-------------|
| Flood extent | Map layer | Blue = new inundation |
| SAR before/after | Map layers | Grayscale backscatter |
| Flood area | Statistic | Hectares |
| Exposed population | Statistic | People in flood zone (GHSL 2020) |
| Affected cropland | Statistic | Hectares (MODIS MCD12Q1) |
| Affected urban | Statistic | Hectares |
| Per-country breakdown | Charts | Bar charts by country |

## Exports

- Flood raster (GeoTIFF, 30 m)
- Flood polygons (SHP)
- Exposed population raster (GeoTIFF)
- Summary statistics (CSV)

---

## Datasets

| Dataset | ID | Resolution |
|---------|----|-----------|
| Sentinel-1 GRD | `COPERNICUS/S1_GRD` | 10 m |
| JRC Surface Water | `JRC/GSW1_4/GlobalSurfaceWater` | 30 m |
| GHSL Population R2023A (2020) | `JRC/GHSL/P2023A/GHS_POP` | 100 m |
| MODIS Land Cover | `MODIS/061/MCD12Q1` | 500 m |
| HydroSHEDS DEM | `WWF/HydroSHEDS/03VFDEM` | ~90 m |
| FAO GAUL Boundaries | `FAO/GAUL/2015/level0` | Vector |

---

## Known Limitations

- SAR detects surface water only — subsurface or heavily vegetated flood areas may be missed
- Very calm open water can produce false negatives in some configurations
- Urban flooding detection is less reliable due to double-bounce radar effects

---

## How to run

1. Sign in at [code.earthengine.google.com](https://code.earthengine.google.com). A Google Earth Engine account is required.
2. Create a new script, paste in the contents of [`sar_flood_mapping_east_africa.js`](sar_flood_mapping_east_africa.js) and click **Run**.
3. Set the area, dates and parameters in the side panel, then run the analysis.
4. Start any exports from the **Tasks** tab. They are saved to your Google Drive.

## License

[MIT](LICENSE)

## Author

**Kevin Ng'eno Kipyegon** · [Portfolio](https://kngeno.github.io/#earth-engine) · [LinkedIn](https://www.linkedin.com/in/ngenokipyegon/)
