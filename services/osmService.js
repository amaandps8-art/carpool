
// Legacy OSM Map Service - DO NOT DELETE YET (Pending Phase 2 cleanup)

export const geocode = async (address) => {
    try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`;
        const response = await fetch(url, {
            headers: { 'User-Agent': 'ST-Carpool-Workspace' } // OSM requires a User-Agent header
        });
        
        if (!response.ok) {
            throw new Error(`OSM Geocode failed with status ${response.status}`);
        }
        
        const data = await response.json();
        if (data.length > 0) {
            return {
                success: true,
                lat: parseFloat(data[0].lat),
                lng: parseFloat(data[0].lon),
                formatted_address: data[0].display_name,
                source: 'OpenStreetMap Legacy'
            };
        }
        
        throw new Error("No matching coordinates found via OSM");
    } catch (err) {
        console.error("OSM Geocode Error:", err);
        throw err;
    }
};

export const reverseGeocode = async (lat, lng) => {
    return {
        success: true,
        address: `[OSM Mock Address] near Lat: ${lat}, Lng: ${lng}`,
        source: 'OpenStreetMap Legacy'
    };
};

export const optimizeRoute = async (shiftType, stops) => {
    return {
        success: true,
        optimizedStops: stops,
        shiftType,
        source: 'OpenStreetMap Legacy'
    };
};