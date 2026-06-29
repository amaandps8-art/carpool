import mongoose from 'mongoose';

const BookingSchema = new mongoose.Schema({
    passengerName: { type: String, required: true },

    passengerEmail: { type: String, default: "" },

    status: { type: String, enum: ['Pending', 'Accepted', 'Rejected', 'Cancelled'], default: 'Pending' },
    timestamp: { type: String, default: () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase() },

    passengerCoordinates: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null }
    },

    etaMinutes: { type: Number, default: null },

    creditsEarned: { type: Number, default: 0 },
    emissionSavedKg: { type: Number, default: 0 }
});

const RideSchema = new mongoose.Schema({
    driverName: { type: String, required: true },

    driverEmail: { type: String, default: "" },
    carNumber: { type: String, required: true },
    startLocation: { type: String, required: true },
    endLocation: { type: String, default: "ST Office Main Gate" },

    viaStop1: { type: String, default: "" },
    viaStop2: { type: String, default: "" },
    isRecurring: { type: Boolean, default: false },
    date: {
        type: String,
        required: function() {

            return !this.isRecurring;
        }
    },
    weeklyDays: {
        type: [String],
        default: []
    },
    time: { type: String, required: true },
    carType: { type: String, required: true },
    carFuelType: { type: String, default: "Petrol" },
    seats: { type: Number, required: true },

    totalSeats: { type: Number, default: 0 },
    distance: { type: Number, default: 0 },

    coordinates: {
        lat: { type: Number, default: 28.4744 },
        lng: { type: Number, default: 77.5030 }
    },

    viaStop1Coordinates: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null }
    },
    viaStop2Coordinates: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null }
    },
    endCoordinates: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null }
    },

    isFrozen: { type: Boolean, default: false },

    isStarted: { type: Boolean, default: false },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },

    driverCreditsEarned: { type: Number, default: 0 },
    totalEmissionSavedKg: { type: Number, default: 0 },
    bookings: [BookingSchema],
    notifications: { type: [String], default: [] }
}, {
    timestamps: true
});

const Ride = mongoose.models.Ride || mongoose.model('Ride', RideSchema);

export default Ride;