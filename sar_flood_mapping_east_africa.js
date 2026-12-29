/*
 * SAR FLOOD EXTENT MAPPING & HUMANITARIAN IMPACT ASSESSMENT
 * East Africa · Kenya · Somalia · Uganda · Ethiopia
 * ─────────────────────────────────────────────────────────────────
 * Sentinel-1 GRD synthetic aperture radar (SAR) change detection.
 * Compares pre-event and post-event backscatter to delineate
 * inundation extent and quantify humanitarian and agricultural impacts.
 *
 * SDG Alignment:
 *   SDG 1  — No Poverty            (displacement, vulnerability)
 *   SDG 2  — Zero Hunger           (affected cropland, food security)
 *   SDG 11 — Sustainable Cities    (exposed urban population)
 *   SDG 13 — Climate Action        (climate-related disaster response)
 *   SDG 15 — Life on Land          (land degradation from inundation)
 *
 * ESG Themes: Climate Resilience · Disaster Risk Reduction ·
 *             Humanitarian Response · Nature-Based Solutions
 *
 * Methodology: UN-SPIDER SAR Flood Mapping (2019)
 *   Step 1 — Load & filter Sentinel-1 IW GRD collections
 *   Step 2 — Apply speckle filter (focal mean, 50 m radius)
 *   Step 3 — Change detection: after/before backscatter ratio
 *   Step 4 — Threshold, clean noise, exclude permanent water & steep slopes
 *   Step 5 — Overlay GHSL population, MODIS land cover, urban extents
 *
 * Key Indicators:
 *   - Flood extent (ha)
 *   - Population in flood zone (GHSL 2015, 250 m)
 *   - Affected cropland (MODIS MCD12Q1, 500 m)
 *   - Affected urban area (MODIS, 500 m)
 *
 * Datasets: Sentinel-1 GRD · JRC GSW · GHSL · MODIS MCD12Q1 ·
 *           WWF HydroSHEDS DEM · FAO GAUL Boundaries
 */

// ═══════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════

var S = {
  // Panel / section — no background colors, clean white
  panel:      { width: '340px', padding: '0px' },
  section:    { margin: '0px 0px 2px 0px', padding: '12px 16px' },
  card:       { margin: '4px 0px 8px 0px', padding: '12px 14px' },

  // Typography
  appTitle:   { fontSize: '16px', fontWeight: 'bold', color: '#1a56db', margin: '0px 0px 1px 0px' },
  appSub:     { fontSize: '11px', color: '#6b7280', margin: '0px 0px 0px 0px' },
  sectionHd:  { fontSize: '11px', fontWeight: 'bold', color: '#374151', margin: '0px 0px 8px 0px' },
  divider:    { fontSize: '11px', fontWeight: 'bold', color: '#1a56db', margin: '0px 0px 6px 0px' },
  label:      { fontSize: '11px', color: '#6b7280', margin: '6px 0px 2px 0px' },
  value:      { fontSize: '22px', fontWeight: 'bold', color: '#111827', margin: '0px 0px 0px 0px' },
  unit:       { fontSize: '11px', color: '#9ca3af', margin: '0px 0px 10px 0px' },
  status:     { fontSize: '11px', color: '#d97706', margin: '4px 0px', fontStyle: 'italic' },
  note:       { fontSize: '10px', color: '#9ca3af', margin: '6px 0px 0px 0px' },
  error:      { fontSize: '11px', color: '#dc2626', margin: '4px 0px' },

  // Buttons
  btnRun:     { fontSize: '13px', fontWeight: 'bold', color: '#ffffff',
                backgroundColor: '#1d4ed8', padding: '8px 0px', margin: '8px 0px 4px 0px' },
  btnDl:      { fontSize: '11px', color: '#1a56db', backgroundColor: 'white',
                padding: '5px 0px', margin: '3px 0px' },

  // Inputs
  textbox:    { fontSize: '12px', color: '#111827', backgroundColor: 'white',
                margin: '0px 0px 4px 0px' },
  select:     { fontSize: '12px', color: '#111827', backgroundColor: 'white' },

  // Legend
  swatch:     { padding: '7px', margin: '0 8px 0 0' },
  legendRow:  { margin: '0 0 5px 0' },
  legendLbl:  { fontSize: '11px', color: '#374151', margin: '0px' }
};

// ═══════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════

var COUNTRIES = ['Kenya', 'Somalia', 'Uganda', 'Ethiopia'];

var COUNTRY_OPTIONS = [
  { label: 'All (KE + SO + UG + ET)', value: 'all' },
  { label: 'Kenya',    value: 'Kenya' },
  { label: 'Somalia',  value: 'Somalia' },
  { label: 'Uganda',   value: 'Uganda' },
  { label: 'Ethiopia', value: 'Ethiopia' }
];

var VIS = {
  before:    { min: -25, max: 0,  palette: ['black', 'white'] },
  after:     { min: -25, max: 0,  palette: ['black', 'white'] },
  diff:      { min: 0,   max: 2,  palette: ['#1a1a2e', '#53d8fb', '#e94560'] },
  flood:     { palette: ['#0066ff'] },
  popCount:  { min: 0, max: 1000,  palette: ['#060606', '#337663', '#99cc66', '#ffffff'] },
  popExp:    { min: 0, max: 1000,  palette: ['#ffff00', '#ff9900', '#ff0000'] },
  cropland:  { min: 0, max: 14,   palette: ['#30b21c'] },
  urban:     { min: 0, max: 13,   palette: ['#aaaaaa'] },
  LC: {
    min: 1, max: 17,
    palette: ['05450a','086a10','54a708','78d203','009900','c6b044','dcd159',
              'dade48','fbff13','b6ff05','27ff87','c24f44','a5a5a5','ff6d4c',
              '69fff8','f9ffa4','1c0dff']
  }
};

// ═══════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════

var state = {
  beforeStart: '2024-01-01',
  beforeEnd:   '2024-01-15',
  afterStart:  '2024-04-01',
  afterEnd:    '2024-04-20',
  country:     'all',
  polarization:      'VH',
  passDirection:     'ASCENDING',
  diffThreshold:     '1.25',
  smoothingRadius:   '50',
  // computed results (populated after run)
  flooded:          null,
  floodedVec:       null,
  popExposed:       null,
  cropAffected:     null,
  urbanAffected:    null,
  aoi:              null
};

// ═══════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════

function getAOI(countryVal) {
  var fc = ee.FeatureCollection('USDOS/LSIB_SIMPLE/2017');
  if (countryVal === 'all') {
    return fc.filter(ee.Filter.inList('country_na', COUNTRIES)).geometry();
  }
  return fc.filter(ee.Filter.eq('country_na', countryVal)).geometry();
}

function dateRange(imgcol) {
  var range = imgcol.reduceColumns(ee.Reducer.minMax(), ['system:time_start']);
  return ee.String('from ')
    .cat(ee.Date(range.get('min')).format('YYYY-MM-dd'))
    .cat(' to ')
    .cat(ee.Date(range.get('max')).format('YYYY-MM-dd'));
}

function sep() {
  return ui.Label({ style: { backgroundColor: '#e94560', height: '1px', margin: '8px 0px', stretch: 'horizontal' } });
}

function spacer(h) {
  return ui.Label({ style: { height: h || '6px', margin: '0px' } });
}

// ═══════════════════════════════════════════════════════════════════
// SIDEBAR — build
// ═══════════════════════════════════════════════════════════════════

// Header
var headerPanel = ui.Panel({
  widgets: [
    ui.Label('SAR Flood Mapping · East Africa', S.appTitle),
    ui.Label('Sentinel-1 Change Detection', S.appSub),
    ui.Label('', { height: '1px', backgroundColor: '#e5e7eb', margin: '8px 0px 0px 0px', stretch: 'horizontal' })
  ],
  style: { padding: '16px 16px 12px 16px' }
});

// ── REGION ──────────────────────────────────────────────────────────
var regionSelect = ui.Select({
  items: COUNTRY_OPTIONS.map(function(o) { return o.label; }),
  value: COUNTRY_OPTIONS[0].label,
  style: S.select,
  onChange: function(v) {
    var match = COUNTRY_OPTIONS.filter(function(o) { return o.label === v; })[0];
    state.country = match ? match.value : 'all';
  }
});

var regionPanel = ui.Panel({
  widgets: [
    ui.Label('REGION', S.divider),
    ui.Label('Study area', S.label),
    regionSelect
  ],
  style: S.section
});

// ── DATES ────────────────────────────────────────────────────────────
function dateRow(labelTxt, defaultVal, onChange) {
  var lbl = ui.Label(labelTxt, S.label);
  var tb  = ui.Textbox({ value: defaultVal, style: S.textbox, onChange: onChange });
  return ui.Panel({ widgets: [lbl, tb], style: { margin: '0px' } });
}

var beforeStartBox = ui.Textbox({ value: state.beforeStart, style: S.textbox,
  onChange: function(v) { state.beforeStart = v; } });
var beforeEndBox   = ui.Textbox({ value: state.beforeEnd,   style: S.textbox,
  onChange: function(v) { state.beforeEnd   = v; } });
var afterStartBox  = ui.Textbox({ value: state.afterStart,  style: S.textbox,
  onChange: function(v) { state.afterStart  = v; } });
var afterEndBox    = ui.Textbox({ value: state.afterEnd,    style: S.textbox,
  onChange: function(v) { state.afterEnd    = v; } });

var datesPanel = ui.Panel({
  widgets: [
    ui.Label('DATE RANGE', S.divider),
    ui.Label('Before flood start (YYYY-MM-DD)', S.label), beforeStartBox,
    ui.Label('Before flood end',                S.label), beforeEndBox,
    ui.Label('After flood start',               S.label), afterStartBox,
    ui.Label('After flood end',                 S.label), afterEndBox,
    ui.Label('Sentinel-1 revisit = 6 days. Use ≥10-day windows.', S.note)
  ],
  style: S.section
});

// ── SAR PARAMS ───────────────────────────────────────────────────────
var polSelect = ui.Select({
  items: ['VH', 'VV'], value: 'VH', style: S.select,
  onChange: function(v) { state.polarization = v; }
});
var passSelect = ui.Select({
  items: ['ASCENDING', 'DESCENDING'], value: 'ASCENDING', style: S.select,
  onChange: function(v) { state.passDirection = v; }
});
var threshBox = ui.Textbox({ value: state.diffThreshold, style: S.textbox,
  onChange: function(v) { state.diffThreshold = v; } });
var smoothBox = ui.Textbox({ value: state.smoothingRadius, style: S.textbox,
  onChange: function(v) { state.smoothingRadius = v; } });

var sarPanel = ui.Panel({
  widgets: [
    ui.Label('SAR PARAMETERS', S.divider),
    ui.Label('Polarization (VH preferred)', S.label),   polSelect,
    ui.Label('Pass direction',              S.label),   passSelect,
    ui.Label('Difference threshold',        S.label),   threshBox,
    ui.Label('Speckle smoothing radius (m)',S.label),   smoothBox,
    ui.Label('Switch pass direction if collections are empty.', S.note)
  ],
  style: S.section
});

// ── RUN BUTTON ───────────────────────────────────────────────────────
var statusLabel = ui.Label('', S.status);
var errorLabel  = ui.Label('', S.error);

// ui.Button doesn't reliably render background color in GEE.
// Wrapping a plain-text button inside a colored panel is the workaround.
var runBtn = ui.Button({
  label: '▶  RUN ANALYSIS',
  style: { fontSize: '13px', fontWeight: 'bold', color: '#1d4ed8', stretch: 'horizontal', margin: '0px' },
  onClick: runAnalysis
});

var runPanel = ui.Panel({
  widgets: [
    ui.Panel({
      widgets: [runBtn],
      style: { backgroundColor: '#dbeafe', margin: '8px 0px 4px 0px', padding: '2px' }
    }),
    statusLabel,
    errorLabel
  ],
  style: { padding: '8px 16px 12px 16px' }
});

// ── RESULTS ──────────────────────────────────────────────────────────
var resFloodHa  = ui.Label('—', S.value);
var resPopExp   = ui.Label('—', S.value);
var resCropHa   = ui.Label('—', S.value);
var resUrbanHa  = ui.Label('—', S.value);
var resDateRange= ui.Label('—', { fontSize: '11px', color: '#6b7280', margin: '0px 0px 10px 0px' });

// Two-column stat cards
function statCard(labelTxt, valueWidget, unitTxt) {
  return ui.Panel({
    widgets: [
      ui.Label(labelTxt, S.label),
      valueWidget,
      ui.Label(unitTxt, S.unit)
    ],
    style: { margin: '0px 4px 0px 0px', stretch: 'horizontal' }
  });
}

var resultsPanel = ui.Panel({
  widgets: [
    ui.Label('RESULTS', S.divider),
    resDateRange,
    ui.Panel({
      widgets: [
        statCard('Flood extent',       resFloodHa,  'hectares'),
        statCard('Exposed people',     resPopExp,   'people')
      ],
      layout: ui.Panel.Layout.Flow('horizontal'),
      style: { margin: '0px' }
    }),
    ui.Panel({
      widgets: [
        statCard('Affected cropland',  resCropHa,   'hectares'),
        statCard('Affected urban',     resUrbanHa,  'hectares')
      ],
      layout: ui.Panel.Layout.Flow('horizontal'),
      style: { margin: '0px' }
    })
  ],
  style: S.section
});

// ── CHART PANEL ──────────────────────────────────────────────────────
var chartContainer = ui.Panel({
  widgets: [ ui.Label('Charts will appear here after running analysis.', S.note) ],
  style: { margin: '0px' }
});

var chartsSection = ui.Panel({
  widgets: [
    ui.Label('CHARTS', S.divider),
    chartContainer
  ],
  style: S.section
});

// ── DOWNLOAD ─────────────────────────────────────────────────────────
var dlFloodRaster = ui.Button({
  label: '⬇  Flood Raster (GeoTIFF → Drive)', style: S.btnDl,
  onClick: function() { exportFloodRaster(); }
});
var dlFloodVector = ui.Button({
  label: '⬇  Flood Polygons (SHP → Drive)',   style: S.btnDl,
  onClick: function() { exportFloodVector(); }
});
var dlPopRaster = ui.Button({
  label: '⬇  Exposed Population (GeoTIFF → Drive)', style: S.btnDl,
  onClick: function() { exportPopRaster(); }
});
var dlStatsCSV = ui.Button({
  label: '⬇  Summary Statistics (CSV → Drive)', style: S.btnDl,
  onClick: function() { exportStatsCSV(); }
});
var dlMapThumb = ui.Button({
  label: '⬇  Map Thumbnail (PNG → Drive)', style: S.btnDl,
  onClick: function() { exportMapThumb(); }
});

var downloadPanel = ui.Panel({
  widgets: [
    ui.Label('EXPORT TO GOOGLE DRIVE', S.divider),
    dlFloodRaster, dlFloodVector, dlPopRaster, dlStatsCSV, dlMapThumb,
    ui.Label('Exports appear in the Tasks tab (top-right). Click Run there to start each job.', S.note)
  ],
  style: S.section
});

// ── LEGEND ───────────────────────────────────────────────────────────
function legendRow(color, text) {
  var swatchStyle = {
    padding: S.swatch.padding,
    margin: S.swatch.margin,
    borderRadius: S.swatch.borderRadius,
    backgroundColor: color
  };
  return ui.Panel({
    widgets: [
      ui.Label({ style: swatchStyle }),
      ui.Label(text, S.legendLbl)
    ],
    layout: ui.Panel.Layout.Flow('horizontal'),
    style: S.legendRow
  });
}

var legendPanel = ui.Panel({
  widgets: [
    ui.Label('LEGEND', S.divider),
    legendRow('#0066ff',  'Flooded areas'),
    legendRow('#30b21c',  'Affected cropland'),
    legendRow('#aaaaaa',  'Affected urban'),
    legendRow('#ff9900',  'Exposed population'),
    legendRow('#888888',  'SAR backscatter (before/after)')
  ],
  style: S.section
});

// ── LAYER VISIBILITY ─────────────────────────────────────────────────
var layerCheckboxes = {};
var LAYER_DEFS = [
  { key: 'flood',    label: 'Flooded areas',         default: true  },
  { key: 'before',   label: 'SAR Before',            default: false },
  { key: 'after',    label: 'SAR After',             default: false },
  { key: 'diff',     label: 'Difference layer',      default: false },
  { key: 'popExp',   label: 'Exposed population',    default: true  },
  { key: 'popCount', label: 'Population density',    default: false },
  { key: 'cropAff',  label: 'Affected cropland',     default: false },
  { key: 'urbanAff', label: 'Affected urban',        default: false },
  { key: 'LC',       label: 'Land cover (MODIS)',    default: false }
];

var layerWidgets = [ui.Label('LAYER VISIBILITY', S.divider)];
LAYER_DEFS.forEach(function(def) {
  var cb = ui.Checkbox({ label: def.label, value: def.default, style: { color: '#374151', fontSize: '11px' } });
  layerCheckboxes[def.key] = cb;
  layerWidgets.push(cb);
});

var layersPanel = ui.Panel({ widgets: layerWidgets, style: S.section });

// ── DISCLAIMER ───────────────────────────────────────────────────────
var disclaimerPanel = ui.Panel({
  widgets: [
    ui.Label(
      'Automated product — no field validation. All estimates carry uncertainty ' +
      'from sensor resolution, date selection, and threshold choices. ' +
      'Adapted from UN-SPIDER (2019).',
      S.note
    )
  ],
  style: { padding: '8px 16px 14px 16px' }
});

// ── ASSEMBLE SIDEBAR ─────────────────────────────────────────────────
var sidebar = ui.Panel({
  widgets: [
    headerPanel,
    ui.Panel({ widgets: [regionPanel, datesPanel, sarPanel], style: { padding: '0px 16px' } }),
    runPanel,
    ui.Panel({ widgets: [resultsPanel, chartsSection, layersPanel, downloadPanel, legendPanel, disclaimerPanel],
               style: { padding: '0px 16px' } })
  ],
  style: { width: S.panel.width, padding: S.panel.padding },
  layout: ui.Panel.Layout.Flow('vertical')
});

// ═══════════════════════════════════════════════════════════════════
// MAP SETUP
// ═══════════════════════════════════════════════════════════════════

// Split view: sidebar left, map right
ui.root.clear();

var mapPanel = ui.Map();
mapPanel.setControlVisibility({ layerList: true, zoomControl: true, mapTypeControl: false });
mapPanel.setOptions('HYBRID');
mapPanel.style().set({ cursor: 'crosshair' });

var splitPanel = ui.SplitPanel({
  firstPanel:  sidebar,
  secondPanel: mapPanel,
  orientation: 'horizontal',
  wipe:        false,
  style:       { stretch: 'both' }
});

ui.root.add(splitPanel);

// Use mapPanel instead of Map global from here on
var Map = mapPanel;

// ═══════════════════════════════════════════════════════════════════
// MAP LAYER REGISTRY  (named layers we can show/hide)
// ═══════════════════════════════════════════════════════════════════

var mapLayers = {};   // key → Map layer object

function setLayer(key, image, visParams, name) {
  if (mapLayers[key]) {
    Map.remove(mapLayers[key]);
  }
  var layer = ui.Map.Layer(image, visParams, name, true);
  mapLayers[key] = layer;
  Map.add(layer);
}

function applyLayerVisibility() {
  LAYER_DEFS.forEach(function(def) {
    if (mapLayers[def.key]) {
      mapLayers[def.key].setShown(layerCheckboxes[def.key].getValue());
    }
  });
}

LAYER_DEFS.forEach(function(def) {
  layerCheckboxes[def.key].onChange(applyLayerVisibility);
});

// ═══════════════════════════════════════════════════════════════════
// CORE ANALYSIS
// ═══════════════════════════════════════════════════════════════════

// ── Population (GHSL R2023A, 2020 epoch) ─────────────────────────────
// Native values are people per 100 m equal-area cell. They are converted to
// people/km² so popSum() can multiply by pixelArea, which stays correct at any
// reduction scale (summing raw cell counts at a coarser scale under-counts,
// because coarser pixels average the counts).
function ghslPopDensity() {
  return ee.Image('JRC/GHSL/P2023A/GHS_POP/2020')
    .multiply(100)                    // per 0.01 km² cell → per km²
    .rename('population_count');
}

function popSum(densityImg, geom, scale) {
  return densityImg.multiply(ee.Image.pixelArea()).divide(1e6)
    .reduceRegion({ reducer: ee.Reducer.sum(), geometry: geom, scale: scale,
                    bestEffort: true, maxPixels: 1e13 })
    .getNumber('population_count');
}

function runAnalysis() {
  // Clear old state
  statusLabel.setValue('⏳ Loading Sentinel-1 collections…');
  errorLabel.setValue('');
  resFloodHa.setValue('…');
  resPopExp.setValue('…');
  resCropHa.setValue('…');
  resUrbanHa.setValue('…');
  resDateRange.setValue('…');
  chartContainer.clear();
  chartContainer.add(ui.Label('Computing…', S.note));

  var pol       = state.polarization;
  var pass      = state.passDirection;
  var threshold = parseFloat(state.diffThreshold);
  var smooth    = parseInt(state.smoothingRadius, 10);

  var aoi = getAOI(state.country);
  state.aoi = aoi;

  Map.centerObject(aoi, 5);

  // ── Sentinel-1 ────────────────────────────────────────────────────
  var col = ee.ImageCollection('COPERNICUS/S1_GRD')
    .filter(ee.Filter.eq('instrumentMode', 'IW'))
    .filter(ee.Filter.listContains('transmitterReceiverPolarisation', pol))
    .filter(ee.Filter.eq('orbitProperties_pass', pass))
    .filter(ee.Filter.eq('resolution_meters', 10))
    .filterBounds(aoi)
    .select(pol);

  var beforeCol = col.filterDate(state.beforeStart, state.beforeEnd);
  var afterCol  = col.filterDate(state.afterStart,  state.afterEnd);

  // Guard: empty collections
  beforeCol.size().evaluate(function(n) {
    if (n === 0) {
      statusLabel.setValue('');
      errorLabel.setValue(
        '✗ No Sentinel-1 images found for BEFORE period. ' +
        'Try a wider date range or switch pass direction.'
      );
    }
  });
  afterCol.size().evaluate(function(n) {
    if (n === 0) {
      statusLabel.setValue('');
      errorLabel.setValue(
        '✗ No Sentinel-1 images found for AFTER period. ' +
        'Try a wider date range or switch pass direction.'
      );
      return;
    }
  });

  statusLabel.setValue('⏳ Mosaicking and filtering…');

  var before = beforeCol.mosaic().clip(aoi);
  var after  = afterCol.mosaic().clip(aoi);

  var beforeF = before.focal_mean(smooth, 'circle', 'meters');
  var afterF  = after.focal_mean(smooth,  'circle', 'meters');

  // ── Flood detection ───────────────────────────────────────────────
  var diff       = afterF.divide(beforeF);
  var diffBinary = diff.gt(threshold);

  var swater     = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('seasonality');
  var swaterMask = swater.gte(10).updateMask(swater.gte(10));

  var flooded = diffBinary.where(swaterMask, 0).updateMask(diffBinary.where(swaterMask, 0));

  var connections = flooded.connectedPixelCount();
  flooded = flooded.updateMask(connections.gte(8));

  var DEM     = ee.Image('WWF/HydroSHEDS/03VFDEM');
  var slope   = ee.Algorithms.Terrain(DEM).select('slope');
  flooded     = flooded.updateMask(slope.lt(5));

  state.flooded = flooded;

  // ── Land cover ────────────────────────────────────────────────────
  var LC = ee.ImageCollection('MODIS/061/MCD12Q1')
    .filterDate('2014-01-01', state.afterEnd)
    .sort('system:index', false)
    .select('LC_Type1')
    .first()
    .clip(aoi);

  var cropland    = LC.updateMask(LC.eq(12).or(LC.eq(14)));
  var urban       = LC.updateMask(LC.eq(13));
  var floodedMod  = flooded.reproject({ crs: LC.projection() });

  var cropAff  = floodedMod.updateMask(cropland);
  var urbanAff = urban.mask(floodedMod).updateMask(urban);

  state.cropAffected  = cropAff;
  state.urbanAffected = urbanAff;

  // ── Population ────────────────────────────────────────────────────
  var popCount = ghslPopDensity().clip(aoi);   // people/km²
  var popExp   = popCount.updateMask(flooded).updateMask(popCount);

  state.popExposed = popExp;

  // ── Map layers ───────────────────────────────────────────────────
  statusLabel.setValue('⏳ Rendering layers…');

  setLayer('before',   beforeF, VIS.before,   'SAR Before');
  setLayer('after',    afterF,  VIS.after,    'SAR After');
  setLayer('diff',     diff,    VIS.diff,     'Difference');
  setLayer('flood',    flooded, VIS.flood,    'Flooded areas');
  setLayer('popCount', popCount,VIS.popCount, 'Population Density');
  setLayer('popExp',   popExp,  VIS.popExp,   'Exposed Population');
  setLayer('LC',       LC,      VIS.LC,       'Land Cover');
  setLayer('cropAff',  cropAff, VIS.cropland, 'Affected Cropland');
  setLayer('urbanAff', urbanAff,VIS.urban,    'Affected Urban');

  applyLayerVisibility();

  // ── Compute statistics ────────────────────────────────────────────
  statusLabel.setValue('⏳ Computing statistics…');

  var floodHa = flooded.select(pol).multiply(ee.Image.pixelArea())
    .reduceRegion({ reducer: ee.Reducer.sum(), geometry: aoi, scale: 100, bestEffort: true, maxPixels: 1e10 })
    .getNumber(pol).divide(10000).round();

  var popExpN = popSum(popExp, aoi, 250).round();

  var cropHa = cropAff.multiply(ee.Image.pixelArea())
    .reduceRegion({ reducer: ee.Reducer.sum(), geometry: aoi, scale: 500, bestEffort: true, maxPixels: 1e10 })
    .getNumber(pol).divide(10000).round();

  var urbanHa = urbanAff.multiply(ee.Image.pixelArea())
    .reduceRegion({ reducer: ee.Reducer.sum(), geometry: aoi, scale: 500, bestEffort: true, maxPixels: 1e10 })
    .getNumber('LC_Type1').divide(10000).round();

  // Store for CSV export
  state._floodHa  = floodHa;
  state._popExpN  = popExpN;
  state._cropHa   = cropHa;
  state._urbanHa  = urbanHa;

  // Fill result panel
  floodHa.evaluate(function(v)  { resFloodHa.setValue(v !== null ? v.toLocaleString() : 'N/A'); });
  popExpN.evaluate(function(v)  { resPopExp.setValue(v !== null  ? v.toLocaleString() : 'N/A'); });
  cropHa.evaluate(function(v)   { resCropHa.setValue(v !== null  ? v.toLocaleString() : 'N/A'); });
  urbanHa.evaluate(function(v)  { resUrbanHa.setValue(v !== null ? v.toLocaleString() : 'N/A'); });

  dateRange(afterCol).evaluate(function(v) {
    resDateRange.setValue('After-event imagery: ' + v);
    statusLabel.setValue('✓ Done');
  });

  // ── Charts ───────────────────────────────────────────────────────
  // For large AOIs, compute stats per-country server-side, then render charts client-side
  computePerCountryStats(pol, flooded, popExp, cropAff, floodHa, popExpN, cropHa, urbanHa);
}

// ═══════════════════════════════════════════════════════════════════
// CHARTS — computed per-country to avoid memory limit
// ═══════════════════════════════════════════════════════════════════

function computePerCountryStats(pol, flooded, popExp, cropAff, floodHa, popExpN, cropHa, urbanHa) {
  chartContainer.clear();
  chartContainer.add(ui.Label('⏳ Computing per-country statistics…', {
    fontSize: '11px', color: '#d97706', margin: '4px 0px', fontStyle: 'italic'
  }));

  var countries = ['Kenya', 'Somalia', 'Uganda', 'Ethiopia'];
  
  // Build a list of ee.Feature, each with per-country stats
  var countryFeats = countries.map(function(country) {
    var geom = ee.FeatureCollection('USDOS/LSIB_SIMPLE/2017')
      .filter(ee.Filter.eq('country_na', country))
      .geometry();
    
    var fHa = flooded.select(pol).multiply(ee.Image.pixelArea())
      .reduceRegion({ reducer: ee.Reducer.sum(), geometry: geom, scale: 1000, bestEffort: true, maxPixels: 1e10 })
      .getNumber(pol).divide(10000);
    
    var popN = popSum(popExp, geom, 1000);
    
    var cHa = cropAff.multiply(ee.Image.pixelArea())
      .reduceRegion({ reducer: ee.Reducer.sum(), geometry: geom, scale: 1000, bestEffort: true, maxPixels: 1e10 })
      .getNumber(pol).divide(10000);
    
    return ee.Feature(null, {
      country:   country,
      flood_ha:  fHa,
      pop_exp:   popN,
      crop_ha:   cHa
    });
  });

  ee.FeatureCollection(countryFeats).evaluate(function(fc) {
    if (!fc || !fc.features) {
      chartContainer.clear();
      chartContainer.add(ui.Label('Chart computation failed.', { color: '#dc2626', fontSize: '11px' }));
      return;
    }
    
    var data = fc.features.map(function(f) { return f.properties; });
    
    chartContainer.clear();
    
    // 1. Aggregated summary (all countries)
    ee.List([floodHa, cropHa, urbanHa]).evaluate(function(vals) {
      if (!vals) return;
      var summaryChart = ui.Chart.array.values({
        array:   ee.Array([vals]),
        axis:    1,
        xLabels: ['Flood extent', 'Affected cropland', 'Affected urban']
      }).setChartType('ColumnChart')
        .setOptions({
          title:      'All Countries — Damage Summary (ha)',
          titleTextStyle: { color: '#374151', fontSize: 12, bold: true },
          backgroundColor: 'white',
          legend:     { position: 'none' },
          hAxis:      { textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
          vAxis:      { title: 'Hectares', titleTextStyle: { color: '#374151' },
                        textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
          colors:     ['#1a56db'],
          bar:        { groupWidth: '60%' }
        });
      chartContainer.add(summaryChart);
      chartContainer.add(spacer('10px'));
    });

    // 2. Flood extent by country
    var floodVals = data.map(function(d) { return d.flood_ha || 0; });
    var countryNames = data.map(function(d) { return d.country; });
    
    var floodChart = ui.Chart.array.values({
      array:   floodVals,
      axis:    0,
      xLabels: countryNames
    }).setChartType('ColumnChart')
      .setOptions({
        title:  'Flood Extent by Country (ha)',
        titleTextStyle: { color: '#374151', fontSize: 11 },
        backgroundColor: 'white',
        legend: { position: 'none' },
        hAxis:  { textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        vAxis:  { title: 'Hectares', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        colors: ['#0066ff'],
        bar:    { groupWidth: '65%' }
      });
    chartContainer.add(floodChart);
    chartContainer.add(spacer('8px'));

    // 3. Exposed population by country
    var popVals = data.map(function(d) { return d.pop_exp || 0; });
    var popChart = ui.Chart.array.values({
      array:   popVals,
      axis:    0,
      xLabels: countryNames
    }).setChartType('ColumnChart')
      .setOptions({
        title:  'Exposed Population by Country',
        titleTextStyle: { color: '#374151', fontSize: 11 },
        backgroundColor: 'white',
        legend: { position: 'none' },
        hAxis:  { textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        vAxis:  { title: 'People', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        colors: ['#f59e0b'],
        bar:    { groupWidth: '65%' }
      });
    chartContainer.add(popChart);
    chartContainer.add(spacer('8px'));

    // 4. Affected cropland by country
    var cropVals = data.map(function(d) { return d.crop_ha || 0; });
    var cropChart = ui.Chart.array.values({
      array:   cropVals,
      axis:    0,
      xLabels: countryNames
    }).setChartType('ColumnChart')
      .setOptions({
        title:  'Affected Cropland by Country (ha)',
        titleTextStyle: { color: '#374151', fontSize: 11 },
        backgroundColor: 'white',
        legend: { position: 'none' },
        hAxis:  { textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        vAxis:  { title: 'Hectares', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        colors: ['#30b21c'],
        bar:    { groupWidth: '65%' }
      });
    chartContainer.add(cropChart);
    chartContainer.add(spacer('8px'));
    
    // 5. Stacked summary by country
    var stackedData = [
      ['Country', 'Flood (ha)', 'Crop (ha)', 'Pop (thousands)'],
      [countryNames[0], floodVals[0], cropVals[0], popVals[0] / 1000],
      [countryNames[1], floodVals[1], cropVals[1], popVals[1] / 1000],
      [countryNames[2], floodVals[2], cropVals[2], popVals[2] / 1000],
      [countryNames[3], floodVals[3], cropVals[3], popVals[3] / 1000]
    ];
    
    var stackedChart = ui.Chart(stackedData, 'ColumnChart')
      .setOptions({
        title:  'Multi-Metric Summary by Country',
        titleTextStyle: { color: '#374151', fontSize: 11 },
        backgroundColor: 'white',
        isStacked: false,
        hAxis:  { title: 'Country', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        vAxis:  { title: 'Value', textStyle: { color: '#374151' }, gridlines: { color: '#e5e7eb' } },
        colors: ['#0066ff', '#30b21c', '#f59e0b'],
        bar:    { groupWidth: '75%' }
      });
    chartContainer.add(stackedChart);
    
    chartContainer.add(ui.Label(
      'All charts computed at 1km scale to avoid memory limits. ' +
      'Download each as PNG or CSV via the ⬇ icon.',
      { fontSize: '10px', color: '#9ca3af', margin: '12px 0px 0px 0px' }
    ));
  });
}

// ═══════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════

function notReady() {
  return !state.flooded || !state.aoi;
}

function exportFloodRaster() {
  if (notReady()) { errorLabel.setValue('Run analysis first.'); return; }
  Export.image.toDrive({
    image:          state.flooded,
    description:    'FloodExtent_EastAfrica',
    fileNamePrefix: 'flood_extent_east_africa',
    region:         state.aoi,
    scale:          30,
    maxPixels:      1e10,
    fileFormat:     'GeoTIFF'
  });
  statusLabel.setValue('✓ Flood raster export queued → Tasks tab');
}

function exportFloodVector() {
  if (notReady()) { errorLabel.setValue('Run analysis first.'); return; }
  var vec = state.flooded.reduceToVectors({
    scale: 30, geometryType: 'polygon', geometry: state.aoi,
    eightConnected: false, bestEffort: true, tileScale: 2
  });
  Export.table.toDrive({
    collection:     vec,
    description:    'FloodPolygons_EastAfrica',
    fileNamePrefix: 'flood_polygons_east_africa',
    fileFormat:     'SHP'
  });
  statusLabel.setValue('✓ Flood vector export queued → Tasks tab');
}

function exportPopRaster() {
  if (!state.popExposed || !state.aoi) { errorLabel.setValue('Run analysis first.'); return; }
  Export.image.toDrive({
    image:          state.popExposed,
    description:    'ExposedPopulation_EastAfrica',
    fileNamePrefix: 'exposed_population_east_africa',
    scale:          250,
    region:         state.aoi,
    maxPixels:      1e10,
    fileFormat:     'GeoTIFF'
  });
  statusLabel.setValue('✓ Population raster export queued → Tasks tab');
}

function exportStatsCSV() {
  if (!state._floodHa || !state.aoi) { errorLabel.setValue('Run analysis first.'); return; }

  // Build a FeatureCollection with one feature per country
  var countries = ['Kenya', 'Somalia', 'Uganda', 'Ethiopia'];
  var pol = state.polarization;
  var countryFC = ee.FeatureCollection('USDOS/LSIB_SIMPLE/2017')
    .filter(ee.Filter.inList('country_na', countries));

  var withStats = countryFC.map(function(feat) {
    var geom  = feat.geometry();
    var fHa   = state.flooded.select(pol).multiply(ee.Image.pixelArea())
      .reduceRegion({ reducer: ee.Reducer.sum(), geometry: geom, scale: 500, bestEffort: true })
      .getNumber(pol).divide(10000).round();
    var popN  = popSum(state.popExposed, geom, 250).round();
    var cropH = state.cropAffected.multiply(ee.Image.pixelArea())
      .reduceRegion({ reducer: ee.Reducer.sum(), geometry: geom, scale: 500, bestEffort: true })
      .getNumber(pol).divide(10000).round();
    return feat.set({
      flood_ha:   fHa,
      pop_exposed: popN,
      crop_ha:    cropH,
      before_start: state.beforeStart,
      before_end:   state.beforeEnd,
      after_start:  state.afterStart,
      after_end:    state.afterEnd
    });
  });

  Export.table.toDrive({
    collection:     withStats,
    description:    'FloodStats_EastAfrica',
    fileNamePrefix: 'flood_stats_east_africa',
    fileFormat:     'CSV',
    selectors:      ['country_na', 'flood_ha', 'pop_exposed', 'crop_ha',
                     'before_start', 'before_end', 'after_start', 'after_end']
  });
  statusLabel.setValue('✓ CSV export queued → Tasks tab');
}

function exportMapThumb() {
  if (notReady()) { errorLabel.setValue('Run analysis first.'); return; }
  var thumb = state.flooded.visualize(VIS.flood);
  Export.image.toDrive({
    image:          thumb,
    description:    'FloodMap_PNG_EastAfrica',
    fileNamePrefix: 'flood_map_east_africa',
    region:         state.aoi,
    scale:          500,
    maxPixels:      1e9,
    fileFormat:     'PNG'
  });
  statusLabel.setValue('✓ Map PNG export queued → Tasks tab');
}

// ═══════════════════════════════════════════════════════════════════
// INITIAL MAP VIEW
// ═══════════════════════════════════════════════════════════════════

Map.centerObject(getAOI('all'), 5);
statusLabel.setValue('Set dates above, then click ▶ RUN ANALYSIS');
