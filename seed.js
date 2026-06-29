const mongoose = require('mongoose');

mongoose.connect('mongodb://127.0.0.1:27017/st_carpool')
    .then(() => console.log("DATABASE: Connected to database successfully."))
    .catch(err => console.error(err));

const locationSchema = new mongoose.Schema({
    name: String,
    location: {
        type: { type: String, default: 'Point' },
        coordinates: [Number]
    }
});

const Location = mongoose.model('Location', locationSchema);

const mockHubs = [
    { name: "Pari Chowk Bus Stand", location: { type: "Point", coordinates: [77.5101, 28.4636] } },
    { name: "The Grand Venice Mall", location: { type: "Point", coordinates: [77.5260, 28.4529] } },
    { name: "Alpha 1 Metro Station Hub", location: { type: "Point", coordinates: [77.5134, 28.4722] } },
    { name: "Alpha 2 Commercial Belt", location: { type: "Point", coordinates: [77.5140, 28.4740] } },
    { name: "Beta 1 Shopping Complex", location: { type: "Point", coordinates: [77.5070, 28.4790] } },
    { name: "Beta 2 Market Area", location: { type: "Point", coordinates: [77.5011, 28.4712] } },
    { name: "Gamma 1 Sector Market", location: { type: "Point", coordinates: [77.5040, 28.4840] } },
    { name: "Gamma 2 Main Gate", location: { type: "Point", coordinates: [77.4990, 28.4810] } },
    { name: "Delta 1 Metro Station", location: { type: "Point", coordinates: [77.5270, 28.4795] } },
    { name: "Delta 2 Residential Hub", location: { type: "Point", coordinates: [77.5310, 28.4830] } },
    { name: "Knowledge Park I Area", location: { type: "Point", coordinates: [77.4995, 28.4610] } },
    { name: "Knowledge Park II Metro Station", location: { type: "Point", coordinates: [77.4975, 28.4715] } },
    { name: "Knowledge Park III Institutional Area", location: { type: "Point", coordinates: [77.4917, 28.4881] } },
    { name: "Knowledge Park IV Tech Zone", location: { type: "Point", coordinates: [77.4660, 28.5110] } },
    { name: "Knowledge Park V Corporate Hub", location: { type: "Point", coordinates: [77.4420, 28.5550] } },
    { name: "Sector Pi-1 Residential Complex", location: { type: "Point", coordinates: [77.4940, 28.4560] } },
    { name: "Sector Pi-2 Commercial Market", location: { type: "Point", coordinates: [77.4915, 28.4612] } },
    { name: "Jagat Farm Market Shopping Hub", location: { type: "Point", coordinates: [77.5100, 28.4770] } },
    { name: "Sharda University Gate 1", location: { type: "Point", coordinates: [77.4820, 28.4730] } },
    { name: "Galgotias University Main Campus", location: { type: "Point", coordinates: [77.5360, 28.3660] } },
    { name: "Gautam Buddha University Main Gate", location: { type: "Point", coordinates: [77.5450, 28.4250] } },
    { name: "India Expo Mart Greater Noida", location: { type: "Point", coordinates: [77.5020, 28.4740] } },
    { name: "Omaxe Connaught Place Mall", location: { type: "Point", coordinates: [77.5300, 28.4680] } },
    { name: "MSX Mall Greater Noida", location: { type: "Point", coordinates: [77.5340, 28.4550] } },
    { name: "Ansal Plaza Mall Greater Noida", location: { type: "Point", coordinates: [77.5230, 28.4570] } },
    { name: "Sector Chi 1 Residential Blocks", location: { type: "Point", coordinates: [77.5180, 28.4350] } },
    { name: "Sector Chi 2 Entry Gate", location: { type: "Point", coordinates: [77.5200, 28.4320] } },
    { name: "Sector Chi 3 Cluster", location: { type: "Point", coordinates: [77.5210, 28.4300] } },
    { name: "Sector Chi 4 Residential Hub", location: { type: "Point", coordinates: [77.5220, 28.4290] } },
    { name: "Omega 1 Sector Entry Gate", location: { type: "Point", coordinates: [77.5180, 28.4410] } },
    { name: "Omega 2 Residential Area", location: { type: "Point", coordinates: [77.5130, 28.4450] } },
    { name: "Zeta 1 Sector Market", location: { type: "Point", coordinates: [77.4940, 28.4980] } },
    { name: "Zeta 2 Living Complex", location: { type: "Point", coordinates: [77.4880, 28.5020] } },
    { name: "ETA 1 Sector Entry Gate", location: { type: "Point", coordinates: [77.4720, 28.4910] } },
    { name: "ETA 2 Housing Society", location: { type: "Point", coordinates: [77.4650, 28.4950] } },
    { name: "Sector Mu 1 Market", location: { type: "Point", coordinates: [77.4850, 28.4410] } },
    { name: "Sector Mu 2 Residential Blocks", location: { type: "Point", coordinates: [77.4790, 28.4450] } },
    { name: "Sector Omicron 1 Hub", location: { type: "Point", coordinates: [77.4650, 28.4610] } },
    { name: "Sector Omicron 2 Complex", location: { type: "Point", coordinates: [77.4580, 28.4680] } },
    { name: "Sector Omicron 3 Sector Gate", location: { type: "Point", coordinates: [77.4510, 28.4720] } },
    { name: "Sector Phi 1 Residential Zone", location: { type: "Point", coordinates: [77.5020, 28.4310] } },
    { name: "Sector Phi 2 Entry Market", location: { type: "Point", coordinates: [77.4970, 28.4350] } },
    { name: "Sector Phi 3 Housing Area", location: { type: "Point", coordinates: [77.4920, 28.4390] } },
    { name: "Sector Sigma 1 Block A", location: { type: "Point", coordinates: [77.5110, 28.4210] } },
    { name: "Sector Sigma 2 Commercial Belt", location: { type: "Point", coordinates: [77.5050, 28.4250] } },
    { name: "Sector Sigma 3 Community Center", location: { type: "Point", coordinates: [77.5010, 28.4280] } },
    { name: "Sector Sigma 4 Enclave", location: { type: "Point", coordinates: [77.4960, 28.4300] } },
    { name: "Sector Theta 1 Commercial Hub", location: { type: "Point", coordinates: [77.4810, 28.4550] } },
    { name: "GL Bajaj Institute Campus Gate", location: { type: "Point", coordinates: [77.4950, 28.4770] } },
    { name: "Shaheed Vijay Singh Pathik Sports Complex", location: { type: "Point", coordinates: [77.5025, 28.4685] } }
];

async function seedDatabase() {
    try {
        await Location.deleteMany({});
        await Location.insertMany(mockHubs);
        await Location.ensureIndexes();
        console.log("Success: Database seeded.");
        mongoose.disconnect();
    } catch (error) {
        console.error(error);
    }
}

seedDatabase();