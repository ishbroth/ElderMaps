// The map as it appears on a car's screen (CarPlay, Android Auto): the same Google map in the realm's style, with the route and where the rider is, and nothing else. The
// phone app's native side loads this page (?car=1) into the car's window and pushes the state in through window.carUpdate; the page takes no touches.

import { useEffect, useRef } from 'react';
import { loadGoogle } from '../lib/google';
import { PALETTE, WORLD_STYLES } from '../lib/styles';
import type { CarPayload } from '../lib/carplay';

const bearing = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
  const r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
};

export default function CarApp() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.documentElement.dataset.look = 'vivid';
    document.title = 'ElderMaps';
    let map: google.maps.Map | null = null, line: google.maps.Polyline | null = null, halo: google.maps.Polyline | null = null, me: google.maps.Marker | null = null, end: google.maps.Marker | null = null;
    let last: { lat: number; lng: number } | null = null, heading = 0, pending: CarPayload | null = null;
    const apply = (p: CarPayload) => {
      if (!map) { pending = p; return; }
      if (!p.active || p.path.length < 4) { line?.setPath([]); halo?.setPath([]); me?.setMap(null); end?.setMap(null); return; }
      const path: google.maps.LatLngLiteral[] = [];
      for (let i = 0; i + 1 < p.path.length; i += 2) path.push({ lat: p.path[i], lng: p.path[i + 1] });
      halo?.setPath(path); line?.setPath(path);
      const here = { lat: p.hereLat, lng: p.hereLng };
      if (p.hereLat !== 0) {
        if (last && (Math.abs(last.lat - here.lat) + Math.abs(last.lng - here.lng)) > 0.00004) heading = bearing(last, here);
        last = here;
        me?.setPosition(here); me?.setMap(map);
        map.moveCamera({ center: here, zoom: 17, heading, tilt: 45 });
      }
      end?.setPosition({ lat: p.destLat, lng: p.destLng }); end?.setMap(map);
    };
    (window as unknown as { carUpdate?: (p: CarPayload) => void }).carUpdate = apply;
    loadGoogle().then(() => {
      if (!box.current) return;
      map = new google.maps.Map(box.current, {
        center: { lat: 40, lng: -98 }, zoom: 15, mapTypeId: 'terrain', disableDefaultUI: true, gestureHandling: 'none', clickableIcons: false, keyboardShortcuts: false,
        backgroundColor: PALETTE.vivid.backdrop, styles: WORLD_STYLES.vivid,
      });
      halo = new google.maps.Polyline({ map, strokeColor: '#1b1408', strokeWeight: 14, strokeOpacity: 0.8, zIndex: 2 });
      line = new google.maps.Polyline({ map, strokeColor: '#e0b44a', strokeWeight: 8, strokeOpacity: 1, zIndex: 3 });
      me = new google.maps.Marker({ icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 6, fillColor: '#f4e2a8', fillOpacity: 1, strokeColor: '#1b1408', strokeWeight: 2 }, zIndex: 9 });
      end = new google.maps.Marker({ icon: { path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: '#b3261e', fillOpacity: 1, strokeColor: '#f4e2a8', strokeWeight: 3 }, zIndex: 8 });
      if (pending) apply(pending);
    }).catch(() => undefined);
    return () => { delete (window as unknown as { carUpdate?: unknown }).carUpdate; };
  }, []);
  return <div ref={box} style={{ position: 'fixed', inset: 0, background: '#0b0d10' }} />;
}
