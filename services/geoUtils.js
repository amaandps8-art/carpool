// =================================================================
// 🌍 GEO UTILITIES — Haversine straight-line distance helpers
// =================================================================
// Used by the passenger "Look for a Ride" radius matching engine.
// This is intentionally a separate, additive file so nothing existing
// (olaMapsService.js, osmService.js) is touched.

/**
 * Straight-line distance between two lat/lng points, in kilometers.
 * Standard Haversine formula.
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
    if ([lat1, lng1, lat2, lng2].some(v => v === null || v === undefined || Number.isNaN(v))) {
        return Infinity;
    }
    const R = 6371; // Earth radius in km
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(deg) {
    return deg * (Math.PI / 180);
}

/**
 * Given a passenger point and a ride document, find the closest distance (km)
 * from the passenger to ANY of the ride's Start / Halt 1 / Halt 2 points
 * (per spec — destination is intentionally excluded from match distance).
 * Returns { distanceKm, matchedStop } or null if the ride has no usable coordinates.
 */
export function closestStopDistance(passengerLat, passengerLng, ride) {
    const candidates = [
        { key: 'start', coords: ride.coordinates },
        { key: 'viaStop1', coords: ride.viaStop1Coordinates },
        { key: 'viaStop2', coords: ride.viaStop2Coordinates }
    ];

    let best = null;
    for (const candidate of candidates) {
        const lat = candidate.coords?.lat;
        const lng = candidate.coords?.lng;
        if (lat === null || lat === undefined || lng === null || lng === undefined) continue;

        const distanceKm = haversineDistanceKm(passengerLat, passengerLng, lat, lng);
        if (!Number.isFinite(distanceKm)) continue;

        if (best === null || distanceKm < best.distanceKm) {
            best = { distanceKm, matchedStop: candidate.key };
        }
    }
    return best;
}

/**
 * Maps a distance in km to the spec's 3-tier radius label.
 */
export function getRadiusLabel(distanceKm) {
    if (distanceKm <= 1) {
        return { label: 'Nearest Rides', color: 'green' };
    } else if (distanceKm <= 3) {
        return { label: 'Nearby Rides', color: 'yellow' };
    } else {
        return { label: 'Far Rides', color: 'red' };
    }
}
