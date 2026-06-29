import dotenv from 'dotenv';
dotenv.config();

const testDirect = async () => {
    const apiKey = process.env.OLA_MAPS_API_KEY;
    const pipeSeparatedStops = "28.535517,77.391029|28.474388,77.503990|28.500000,77.400000";
    const url = `https://api.olamaps.io/routing/v1/routeOptimizer?locations=${pipeSeparatedStops}&api_key=${apiKey}`;
    
    console.log("Calling:", url.replace(apiKey, "HIDDEN"));
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: "{}"
    });
    
    const text = await response.text();
    console.log("Status:", response.status);
    console.log("Response:", text);
};
testDirect();
