export const geocode = async (address, biasLat, biasLng) => {
    const apiKey = process.env.OLA_MAPS_API_KEY;
    if (!apiKey) throw new Error("OLA_MAPS_API_KEY is not defined");

    try {
        let url = `https://api.olamaps.io/places/v1/geocode?address=${encodeURIComponent(address)}&api_key=${apiKey}`;
        
        // 🚀 STRICT LOCATION BIAS CHECK: Kisi bhi tarah ke kharab parameter ko rokne ke liye
        if (biasLat && biasLng && biasLat !== 'undefined' && biasLng !== 'undefined' && biasLat !== 'null' && biasLng !== 'null') {
            url += `&location=${biasLat},${biasLng}`;
        }

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Ola Maps Geocode failed with status ${response.status}`);
        }
        
        const data = await response.json();
        const results = data.geocodingResults || data.results || [];
        
        if (results.length > 0) {
            const firstMatch = results[0];
            const location = firstMatch.geometry?.location;
            return {
                success: true,
                lat: location?.lat,
                lng: location?.lng,
                formatted_address: firstMatch.formatted_address || address,
                source: 'Ola Maps API'
            };
        }
        
        throw new Error("No matching coordinates found via Ola Maps");
    } catch (err) {
        console.error("Ola Maps Geocode Error:", err);
        throw err;
    }
};

export const reverseGeocode = async (lat, lng) => {
    const apiKey = process.env.OLA_MAPS_API_KEY;
    if (!apiKey) throw new Error("OLA_MAPS_API_KEY is not defined");

    try {
        const url = `https://api.olamaps.io/places/v1/reverse-geocode?latlng=${lat},${lng}&api_key=${apiKey}`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Ola Maps Reverse Geocode failed with status ${response.status}`);
        }
        
        const data = await response.json();
        const address = data.results && data.results.length > 0 
            ? data.results[0].formatted_address 
            : `Unknown Location (${lat}, ${lng})`;
            
        return {
            success: true,
            address,
            rawResponse: data,
            source: 'Ola Maps API'
        };
    } catch (err) {
        console.error("Ola Maps Reverse Geocode Error:", err);
        throw err;
    }
};

export const optimizeRoute = async (shiftType, stops) => {
    const apiKey = process.env.OLA_MAPS_API_KEY;
    if (!apiKey) throw new Error("OLA_MAPS_API_KEY is not defined");

    if (!stops || stops.length < 2) {
        throw new Error("At least 2 stops are required for route optimization.");
    }

    try {
        const pipeSeparatedStops = stops.map(stop => `${stop.lat},${stop.lng}`).join('|');
        const url = `https://api.olamaps.io/routing/v1/routeOptimizer?locations=${pipeSeparatedStops}&api_key=${apiKey}`;
        
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: "{}"
        });
        
        if (!response.ok) {
            throw new Error(`Ola Maps Route Optimizer failed with status ${response.status}`);
        }
        
        const data = await response.json();
        return {
            success: true,
            optimizedStops: data,
            shiftType,
            source: 'Ola Maps API'
        };
    } catch (err) {
        console.error("Ola Maps Route Optimizer Error:", err);
        throw err;
    }
};