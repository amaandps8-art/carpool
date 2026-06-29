

const testReverseGeocode = async () => {
    console.log("--- Testing Reverse Geocode ---");
    try {
        const response = await fetch("http://localhost:3000/api/maps/reverse-geocode?lat=28.627620&lng=77.372580");
        const data = await response.json();
        console.log("Reverse Geocode Response:", JSON.stringify(data, null, 2));
    } catch (err) {
        console.error("Error:", err.message);
    }
};

const testRouteOptimizer = async () => {
    console.log("\n--- Testing Route Optimizer (Morning Shift) ---");
    try {
        const response = await fetch("http://localhost:3000/api/maps/optimize-route", {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                shiftType: "MORNING",
                stops: [
                    {lat: 28.535517, lng: 77.391029}, 
                    {lat: 28.474388, lng: 77.503990},
                    {lat: 28.500000, lng: 77.400000}
                ]
            })
        });
        const data = await response.json();
        console.log("Route Optimizer Response:", JSON.stringify(data, null, 2));
    } catch (err) {
        console.error("Error:", err.message);
    }
};

const runTests = async () => {
    await testReverseGeocode();
    await testRouteOptimizer();
};

runTests();
