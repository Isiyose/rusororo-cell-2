import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, LayersControl, GeoJSON, useMap, useMapEvents } from 'react-leaflet';
import { collection, onSnapshot } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import { useCell } from '../context/CellContext';
import { useLanguage } from '../context/LanguageContext';
import { Search, Map as MapIcon, Layers, Info, Maximize, Minimize, Loader2, Navigation, Crosshair } from 'lucide-react';
import L from 'leaflet';

// Fix for default marker icons in Leaflet with React
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: markerIcon,
    iconRetinaUrl: markerIcon2x,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

function MapController({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

function MapEvents({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export function MapView() {
  const { activeCell } = useCell();
  const { t } = useLanguage();
  const [isibos, setIsibos] = useState<any[]>([]);
  const [citizens, setCitizens] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [mapType, setMapType] = useState<'street' | 'satellite'>('street');
  const [mapCenter, setMapCenter] = useState<[number, number]>([-1.9830, 30.0860]);
  const [mapZoom, setMapZoom] = useState(15);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [clickedCoords, setClickedCoords] = useState<[number, number] | null>(null);

  const handleLocateMe = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        setMapCenter([position.coords.latitude, position.coords.longitude]);
        setMapZoom(18);
      }, (error) => {
        console.error("Error getting location", error);
        alert("Could not get your location. Please ensure location services are enabled.");
      });
    } else {
      alert("Geolocation is not supported by this browser.");
    }
  };

  // Mock Village Boundary (Taba Village)
  const villageBoundary: any = {
    "type": "Feature",
    "properties": { "name": "Taba Village" },
    "geometry": {
      "type": "Polygon",
      "coordinates": [[
        [30.0820, -1.9810],
        [30.0900, -1.9810],
        [30.0920, -1.9850],
        [30.0880, -1.9880],
        [30.0820, -1.9870],
        [30.0800, -1.9840],
        [30.0820, -1.9810]
      ]]
    }
  };

  useEffect(() => {
    setIsLoading(true);
    const unsubIsibos = onSnapshot(collection(activeCell.db, 'isibos'), (snapshot) => {
      setIsibos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setIsLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'isibos');
      setIsLoading(false);
    });
    const unsubCitizens = onSnapshot(collection(activeCell.db, 'citizens'), (snapshot) => {
      setCitizens(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter((c: any) => !c.isArchived));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'citizens');
    });
    return () => {
      unsubIsibos();
      unsubCitizens();
    };
  }, [activeCell.db]);

  // Center of Nyanza Cell / Taba Village (Gatenga Sector, Kicukiro)
  const center: [number, number] = [-1.9830, 30.0860];

  return (
    <div className={`animate-in fade-in flex flex-col transition-all duration-300 ${isFullscreen ? 'fixed inset-0 z-[9999] bg-white dark:bg-slate-950 p-4' : 'h-[calc(100vh-160px)]'}`}>
      <div className="bg-gradient-to-r from-emerald-800 to-teal-700 p-6 rounded-3xl text-white mb-6 shadow-xl flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold mb-1">{t('sd_map')}</h2>
          <p className="text-white/80 text-sm">Visualize Isibos and population distribution across Taba Village.</p>
        </div>
        
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
          <button 
            onClick={handleLocateMe}
            className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/20 hover:bg-white/20 transition-all text-sm font-bold"
            title="Find my location"
          >
            <Navigation size={18} />
            <span className="hidden sm:inline">Locate Me</span>
          </button>

          <button 
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/20 hover:bg-white/20 transition-all text-sm font-bold"
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>

          <div className="relative flex-grow md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50" size={16} />
            <input 
              type="text" 
              placeholder="Search Isibo..." 
              className="w-full pl-10 pr-4 py-2 bg-white/10 backdrop-blur-md border border-white/20 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-white/30 placeholder:text-white/40"
              value={searchTerm}
              onChange={(e) => {
                const val = e.target.value;
                setSearchTerm(val);
                const found = isibos.find(i => i.name.toLowerCase() === val.toLowerCase());
                if (found && found.lat && found.lng) {
                  setMapCenter([Number(found.lat), Number(found.lng)]);
                  setMapZoom(17);
                }
              }}
            />
          </div>
          
          <div className="hidden lg:flex gap-4">
            <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20">
              <span className="text-[10px] font-bold uppercase tracking-widest block opacity-70">Total Isibos</span>
              <span className="text-xl font-black">{isibos.length}</span>
            </div>
            <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20">
              <span className="text-[10px] font-bold uppercase tracking-widest block opacity-70">Total Citizens</span>
              <span className="text-xl font-black">{citizens.length}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-grow flex gap-6 overflow-hidden relative">
        {isLoading && (
          <div className="absolute inset-0 z-[2000] bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm flex items-center justify-center rounded-3xl">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-400">Loading Map Data...</p>
            </div>
          </div>
        )}
        <div className="flex-grow rounded-3xl overflow-hidden border-4 border-white dark:border-slate-800 shadow-2xl z-0 relative">
          <MapContainer center={mapCenter} zoom={mapZoom} style={{ height: '100%', width: '100%' }}>
            <MapController center={mapCenter} zoom={mapZoom} />
            <MapEvents onMapClick={(lat, lng) => setClickedCoords([lat, lng])} />
            <LayersControl position="topright">
              <LayersControl.BaseLayer checked name="Street View">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
              </LayersControl.BaseLayer>
              <LayersControl.BaseLayer name="Satellite View">
                <TileLayer
                  attribution='&copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                />
              </LayersControl.BaseLayer>
            </LayersControl>

            <GeoJSON 
              data={villageBoundary} 
              style={{ 
                color: '#10b981', 
                weight: 3, 
                fillColor: '#10b981', 
                fillOpacity: 0.05,
                dashArray: '5, 10'
              }} 
            />
            
            {clickedCoords && (
              <Marker position={clickedCoords}>
                <Popup>
                  <div className="p-2">
                    <p className="text-xs font-bold text-slate-500 uppercase mb-1">Clicked Coordinates</p>
                    <code className="text-[10px] bg-slate-100 p-1 rounded block mb-2">
                      Lat: {clickedCoords[0].toFixed(6)}<br/>
                      Lng: {clickedCoords[1].toFixed(6)}
                    </code>
                    <p className="text-[10px] text-slate-400 italic">Use these to update Isibo locations for better accuracy.</p>
                  </div>
                </Popup>
              </Marker>
            )}

            {isibos.filter(i => i.name.toLowerCase().includes(searchTerm.toLowerCase())).map(isibo => {
              const lat = Number(isibo.lat);
              const lng = Number(isibo.lng);
              
              if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) return null;
              
              const memberCount = citizens.filter(c => c.isibo === isibo.name).length;
              const radius = Math.min(50, 10 + memberCount * 2);

              return (
                <React.Fragment key={isibo.id}>
                  <Marker position={[lat, lng]}>
                    <Popup>
                      <div className="p-1">
                        <h3 className="font-bold text-lg text-emerald-700 m-0">{isibo.name}</h3>
                        <p className="text-sm text-slate-600 mb-2">Leader: {isibo.leader}</p>
                        <div className="bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                          <span className="text-xs font-bold text-emerald-800 uppercase block">Population</span>
                          <span className="text-xl font-black text-emerald-600">{memberCount}</span>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                  
                  {/* Heatmap effect using CircleMarker */}
                  <CircleMarker 
                    center={[lat, lng]} 
                    radius={radius}
                    pathOptions={{ 
                      fillColor: '#10b981', 
                      color: '#10b981', 
                      weight: 1, 
                      opacity: 0.3, 
                      fillOpacity: 0.2 
                    }}
                  />
                </React.Fragment>
              );
            })}
          </MapContainer>
          
          {/* Map Overlay Legend */}
          <div className="absolute bottom-6 left-6 z-[1000] bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Map Legend</h4>
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              <span className="text-xs font-medium">Isibo Location</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-500/30"></div>
              <span className="text-xs font-medium">Population Density</span>
            </div>
          </div>
        </div>

        {/* Sidebar with stats */}
        <div className="hidden lg:flex flex-col w-80 gap-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <h3 className="font-bold text-slate-800 dark:text-white mb-4">Top Isibos by Population</h3>
            <div className="space-y-4">
              {isibos
                .map(i => ({ ...i, count: citizens.filter(c => c.isibo === i.name).length }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5)
                .map((isibo, idx) => (
                  <div key={isibo.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-black text-slate-300 dark:text-slate-700">0{idx + 1}</span>
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{isibo.name}</span>
                    </div>
                    <span className="text-xs font-bold bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">{isibo.count}</span>
                  </div>
                ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex-grow">
            <h3 className="font-bold text-slate-800 dark:text-white mb-4">Geospatial Insights</h3>
            <div className="space-y-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              <p>
                The map displays the spatial distribution of <strong>{isibos.length} Isibos</strong> within Taba Village.
              </p>
              <p>
                Green circles represent <strong>Population Density</strong>. Larger circles indicate higher concentrations of citizens in that specific Isibo.
              </p>
              <p>
                This data helps administrators allocate resources effectively, plan for infrastructure, and respond to emergencies based on where people are located.
              </p>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs italic">Data is updated in real-time as citizens are registered or transferred.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
