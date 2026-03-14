import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import { collection, onSnapshot } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import { useCell } from '../context/CellContext';
import { useLanguage } from '../context/LanguageContext';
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

export function MapView() {
  const { activeCell } = useCell();
  const { t } = useLanguage();
  const [isibos, setIsibos] = useState<any[]>([]);
  const [citizens, setCitizens] = useState<any[]>([]);

  useEffect(() => {
    const unsubIsibos = onSnapshot(collection(activeCell.db, 'isibos'), (snapshot) => {
      setIsibos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'isibos');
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
    <div className="animate-in fade-in h-[calc(100vh-160px)] flex flex-col">
      <div className="bg-gradient-to-r from-emerald-800 to-teal-700 p-6 rounded-3xl text-white mb-6 shadow-xl flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold mb-1">{t('sd_map')}</h2>
          <p className="text-white/80 text-sm">Visualize Isibos and population distribution across Taba Village (Nyanza Cell, Gatenga Sector).</p>
        </div>
        <div className="hidden md:flex gap-4">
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

      <div className="flex-grow flex gap-6 overflow-hidden">
        <div className="flex-grow rounded-3xl overflow-hidden border-4 border-white dark:border-slate-800 shadow-2xl z-0 relative">
          <MapContainer center={center} zoom={14} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {isibos.map(isibo => {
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
