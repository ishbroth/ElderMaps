// The link to Google's Street View picture of a spot (looking at the spot from the nearest street panorama). Asking which panorama is nearest is free; the picture itself is only requested by streetCache.ts.

const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
type LatLng = { lat: number; lng: number };

function headingTo(from: LatLng, to: LatLng): number {
  const r = Math.PI / 180;
  const y = Math.sin((to.lng - from.lng) * r) * Math.cos(to.lat * r);
  const x = Math.cos(from.lat * r) * Math.sin(to.lat * r) - Math.sin(from.lat * r) * Math.cos(to.lat * r) * Math.cos((to.lng - from.lng) * r);
  return Math.round((Math.atan2(y, x) / r + 360) % 360);
}

export async function streetViewPictureUrl(position: LatLng): Promise<string | null> {
  if (!KEY) return null;
  try {
    const { StreetViewService, StreetViewSource } = (await google.maps.importLibrary('streetView')) as google.maps.StreetViewLibrary;
    const result = await new StreetViewService().getPanorama({ location: position, radius: 60, source: StreetViewSource.OUTDOOR });
    const at = result.data?.location?.latLng;
    if (!at) return null;
    const params = new URLSearchParams({ size: '640x640', location: `${at.lat()},${at.lng()}`, heading: String(headingTo({ lat: at.lat(), lng: at.lng() }, position)), pitch: '6', fov: '90', source: 'outdoor', key: KEY });
    return `https://maps.googleapis.com/maps/api/streetview?${params}`;
  } catch { return null; }
}
