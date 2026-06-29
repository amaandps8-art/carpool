import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import { fileURLToPath } from 'url';
import path from 'path';
import dotenv from 'dotenv';
import http from 'http';
import { Server } from 'socket.io';
import * as olaMapsService from './services/olaMapsService.js';
import * as osmService from './services/osmService.js';
import { closestStopDistance, getRadiusLabel } from './services/geoUtils.js';

import Ride from './models/Ride.js';

dotenv.config();

const USE_OLA_MAPS = process.env.USE_OLA_MAPS !== 'false';

const EMISSION_FACTORS_KG_PER_KM = { Petrol: 0.192, Diesel: 0.171, CNG: 0.130, EV: 0.001 };
const PASSENGER_CREDITS_PER_KM = 1.2;
const DRIVER_BASE_CREDITS = 5;
const DRIVER_FUEL_CREDITS = { Petrol: 1, Diesel: 0.8, CNG: 1.5, EV: 1.8 };

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
    cors: { origin: '*' }
});

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/st_carpool";
mongoose.connect(MONGODB_URI)
    .then(() => console.log("⚙️  DATABASE: Connected smoothly."))
    .catch(err => console.error("❌ DATABASE Error:", err));

const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    profilePic: { type: String, default: "" },
    hasSetProfilePic: { type: Boolean, default: false },
    name: { type: String, default: "" },
    pin: { type: String, default: null },
    carModel: { type: String, default: "" },
    carFuelType: { type: String, default: "Petrol" },
    carNumber: { type: String, default: "" },
    driverCredits: { type: Number, default: 0 },
    passengerCredits: { type: Number, default: 0 },
    totalEmissionSavedKg: { type: Number, default: 0 },
    rewards: {
        cafeCoupon:    { type: String, default: null },
        parkingSlot:   { type: String, default: null },
        appleDiscount: { type: String, default: null }
    }
});
const User = mongoose.models.User || mongoose.model('User', userSchema);

function deriveDisplayNameServer(email) {
    if (!email) return 'Guest';
    const namePart = email.split('@')[0].replace(/[._]/g, ' ');
    return namePart.replace(/\b\w/g, c => c.toUpperCase());
}

function generateCouponId(displayName) {
    return displayName.toUpperCase().split('').map(c => {
        const pos = c.charCodeAt(0) - 64;
        return (pos >= 1 && pos <= 26) ? String(pos) : '';
    }).join('');
}

function generateAppleCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const rand = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `APL-${rand(4)}-${rand(4)}-${rand(4)}`;
}

async function assignParkingSlot() {
    const taken = await User.countDocuments({ 'rewards.parkingSlot': { $ne: null } });
    return `L-${String(taken).padStart(2, '0')}`;
}

app.post('/api/rewards/generate/:email', async (req, res) => {
    const email = decodeURIComponent(req.params.email);
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ error: 'User not found' });

        const total = parseFloat(((user.driverCredits || 0) + (user.passengerCredits || 0)).toFixed(2));
        const displayName = deriveDisplayNameServer(email);
        const updates = {};

        if (total >= 150 && !user.rewards?.cafeCoupon) {
            updates['rewards.cafeCoupon'] = `#${generateCouponId(displayName)}`;
        }
        if (total >= 250 && !user.rewards?.parkingSlot) {
            updates['rewards.parkingSlot'] = await assignParkingSlot();
        }
        if (total >= 400 && !user.rewards?.appleDiscount) {
            updates['rewards.appleDiscount'] = generateAppleCode();
        }

        let finalUser = user;
        if (Object.keys(updates).length > 0) {
            finalUser = await User.findOneAndUpdate({ email }, { $set: updates }, { new: true });
        }

        const rewards = {
            cafeCoupon:    finalUser.rewards?.cafeCoupon    || updates['rewards.cafeCoupon']    || null,
            parkingSlot:   finalUser.rewards?.parkingSlot   || updates['rewards.parkingSlot']   || null,
            appleDiscount: finalUser.rewards?.appleDiscount || updates['rewards.appleDiscount'] || null
        };

        res.status(200).json({ success: true, rewards });
    } catch (err) {
        console.error('Reward generation failed:', err);
        res.status(500).json({ error: 'Failed to generate rewards' });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'welcome.html'));
});

app.get('/api/rides/all', async (req, res) => {
    try {
        const rides = await Ride.find({});
        res.status(200).json(rides);
    } catch (err) {
        console.error("Failed to read rides:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

app.post('/api/rides/nearby', async (req, res) => {
    const { lat, lng, date } = req.body;
    const passengerLat = parseFloat(lat);
    const passengerLng = parseFloat(lng);

    if (Number.isNaN(passengerLat) || Number.isNaN(passengerLng)) {
        return res.status(400).json({ error: "Valid lat/lng are required." });
    }

    try {

        const rides = await Ride.find({ seats: { $gt: 0 }, isFrozen: { $ne: true } });

        const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

        const matched = rides
            .filter(ride => {

                if (!ride.isRecurring && ride.date < todayIST) return false;

                if (!date) return true;
                if (ride.isRecurring) {

                    const requestedWeekday = WEEKDAY_NAMES[new Date(`${date}T00:00:00`).getDay()];
                    return ride.weeklyDays.includes(requestedWeekday);
                }

                return ride.date === date;
            })
            .map(ride => {
                const match = closestStopDistance(passengerLat, passengerLng, ride);
                if (!match) return null;

                const { label, color } = getRadiusLabel(match.distanceKm);
                return {
                    ...ride.toObject(),
                    matchDistanceKm: parseFloat(match.distanceKm.toFixed(2)),
                    matchedStop: match.matchedStop,
                    matchLabel: label,
                    matchColor: color
                };
            })
            .filter(Boolean)
            .sort((a, b) => a.matchDistanceKm - b.matchDistanceKm);

        res.status(200).json(matched);
    } catch (err) {
        console.error("Nearby ride matching failed:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

app.post('/api/rides/create', async (req, res) => {
    try {
        const {
            driverName, driverEmail, carNumber, startLocation, viaStop1, viaStop2,
            endLocation, isRecurring, date, weeklyDays, time,
            carType, carFuelType, seats, distance, coordinates,
            viaStop1Coordinates, viaStop2Coordinates, endCoordinates
        } = req.body;

        const newRide = new Ride({
            driverName, driverEmail, carNumber, startLocation, viaStop1, viaStop2, endLocation,
            isRecurring, date, weeklyDays, time, carType, carFuelType, seats,

            totalSeats: seats,
            distance, coordinates, viaStop1Coordinates, viaStop2Coordinates, endCoordinates
        });

        await newRide.save();

        io.emit('rideBroadcast', newRide);

        res.status(201).json({ success: true, message: "Ride saved successfully!", newRide });
    } catch (err) {
        console.error("Error creating ride:", err);
        res.status(500).json({ error: "Failed to create ride.", details: err.message });
    }
});

app.post('/api/rides/book/:id', async (req, res) => {
    const { id } = req.params;

    const { passengerName, passengerEmail, passengerCoordinates } = req.body;
    try {

        const targetRide = await Ride.findById(id);
        if (!targetRide) {
            return res.status(404).json({ error: "Ride not found." });
        }
        if (targetRide.isFrozen) {
            return res.status(400).json({ error: "This ride's bookings are closed — the driver has frozen the roster." });
        }

        const timestamp = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase();

        const liveAlertText = `${passengerName} wants to book a seat in your car`;

        const alertString = `${passengerName} booked a seat in your car at ${timestamp}!`;

        const updatedRide = await Ride.findByIdAndUpdate(
            id,
            {
                $push: {
                    notifications: alertString,
                    bookings: {
                        passengerName,
                        passengerEmail,
                        status: 'Pending',
                        timestamp,
                        passengerCoordinates: passengerCoordinates || { lat: null, lng: null }
                    }
                }
            },
            { new: true }
        );

        if (!updatedRide) {
            return res.status(404).json({ error: "Ride not found." });
        }

        io.emit('newBooking', {
            rideId: updatedRide._id,
            driverName: updatedRide.driverName,
            passengerName,
            passengerEmail,
            alertText: liveAlertText,
            legacyNotificationText: alertString,
            startLocation: updatedRide.startLocation,
            endLocation: updatedRide.endLocation,
            passengerCoordinates: passengerCoordinates || { lat: null, lng: null }
        });

        res.status(200).json({ success: true, updatedRide });
    } catch (err) {
        console.error("Booking failed:", err);
        res.status(500).json({ error: "Booking failed." });
    }
});

async function calculateEtaMinutes(originCoords, destinationCoords) {
    if (!originCoords?.lat || !destinationCoords?.lat) return null;

    try {
        const stops = [originCoords, destinationCoords];
        const routeResult = USE_OLA_MAPS
            ? await olaMapsService.optimizeRoute('eta', stops)
            : await osmService.optimizeRoute('eta', stops);

        const raw = routeResult?.optimizedStops;
        const legs = raw?.routes?.[0]?.legs || [];

        if (legs.length > 0) {
            const totalDurationSeconds = legs.reduce((sum, leg) => sum + (leg.duration || 0), 0);
            if (totalDurationSeconds > 0) {
                return Math.round(totalDurationSeconds / 60);
            }

            const totalDistanceMeters = legs.reduce((sum, leg) => sum + (leg.distance || 0), 0);
            if (totalDistanceMeters > 0) {
                const distanceKm = totalDistanceMeters / 1000;
                const ASSUMED_AVG_SPEED_KMPH = 30;
                return Math.max(1, Math.round((distanceKm / ASSUMED_AVG_SPEED_KMPH) * 60));
            }
        }

        return null;
    } catch (err) {
        console.error("ETA calculation fallback triggered:", err.message);
        return null;
    }
}

app.post('/api/rides/action', async (req, res) => {
    const { rideId, passengerName, actionType, notificationText } = req.body;
    try {
        let updateOperations = { $pull: { notifications: notificationText } };
        if (actionType === 'Accept') updateOperations.$inc = { seats: -1 };
        await Ride.findByIdAndUpdate(rideId, updateOperations);

        const resolvedStatus = actionType === 'Accept' ? 'Accepted' : 'Rejected';
        let etaMinutes = null;

        const rideForEta = await Ride.findById(rideId);
        const booking = rideForEta?.bookings.find(b => b.passengerName === passengerName && b.status === 'Pending');

        if (actionType === 'Accept' && rideForEta && booking) {
            etaMinutes = await calculateEtaMinutes(rideForEta.coordinates, booking.passengerCoordinates);
        }

        const updatedRide = await Ride.findOneAndUpdate(
            { _id: rideId, "bookings.passengerName": passengerName },
            {
                $set: {
                    "bookings.$.status": resolvedStatus,
                    ...(etaMinutes !== null ? { "bookings.$.etaMinutes": etaMinutes } : {})
                }
            },
            { new: true }
        );

        if (!updatedRide) return res.status(404).json({ error: "Ride or booking not found." });

        io.emit('bookingResolved', {
            rideId: updatedRide._id,
            passengerName,
            status: resolvedStatus,
            etaMinutes,
            creditsEarned: 0,
            emissionSavedKg: 0,
            seatsRemaining: updatedRide.seats
        });
        io.emit('rideUpdated', updatedRide);

        res.status(200).json({ success: true, updatedRide, etaMinutes });
    } catch (err) {
        console.error("Action configuration failed:", err);
        res.status(500).json({ error: "Action configuration failed." });
    }
});

app.post('/api/rides/freeze/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const ride = await Ride.findById(id);
        if (!ride) return res.status(404).json({ error: "Ride not found." });
        if (ride.isFrozen) return res.status(400).json({ error: "This ride is already frozen." });

        const updatedRide = await Ride.findByIdAndUpdate(
            id,
            { $set: { isFrozen: true } },
            { new: true }
        );

        io.emit('rideUpdated', updatedRide);

        const acceptedCount = ride.bookings.filter(b => b.status === 'Accepted').length;
        res.status(200).json({
            success: true,
            updatedRide,
            breakdown: { acceptedCount, totalSeats: ride.totalSeats }
        });
    } catch (err) {
        console.error("Freeze booking failed:", err);
        res.status(500).json({ error: "Failed to freeze booking." });
    }
});

function isAfterBuffer(ride, bufferMinutes = 30) {
    try {
        const dateStr = ride.date || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        const timeStr = ride.time || '00:00';
        const rideDateTime = new Date(`${dateStr}T${timeStr}:00`);
        const bufferTime = new Date(rideDateTime.getTime() + bufferMinutes * 60 * 1000);
        return new Date() >= bufferTime;
    } catch { return false; }
}

async function completeRide(rideId) {
    const ride = await Ride.findById(rideId);
    if (!ride || ride.isCompleted) return null;

    const acceptedBookings = ride.bookings.filter(b => b.status === 'Accepted');
    const acceptedCount = acceptedBookings.length;
    const occupancyRatio = ride.totalSeats > 0 ? acceptedCount / ride.totalSeats : 0;
    const fuelCredit = DRIVER_FUEL_CREDITS[ride.carFuelType] || DRIVER_FUEL_CREDITS.Petrol;
    const driverCreditsEarned = parseFloat(
        (DRIVER_BASE_CREDITS + (occupancyRatio * (ride.distance || 0) * fuelCredit)).toFixed(2)
    );
    const emissionFactor = EMISSION_FACTORS_KG_PER_KM[ride.carFuelType] || EMISSION_FACTORS_KG_PER_KM.Petrol;

    const distance = ride.distance || 0;
    const passengerCreditsEarned = parseFloat((distance * PASSENGER_CREDITS_PER_KM).toFixed(2));
    const emissionPerCar = parseFloat((distance * emissionFactor).toFixed(3));
    const totalEmissionSaved = parseFloat((emissionPerCar * acceptedCount).toFixed(3));
    const emissionSavedPerPassenger = acceptedCount > 0
        ? parseFloat((totalEmissionSaved / acceptedCount).toFixed(3))
        : 0;

    const updatedRide = await Ride.findByIdAndUpdate(
        rideId,
        {
            $set: {
                isCompleted: true,
                isStarted: false,
                completedAt: new Date(),
                driverCreditsEarned,
                totalEmissionSavedKg: totalEmissionSaved
            }
        },
        { new: true }
    );

    if (ride.driverEmail) {
        await User.findOneAndUpdate(
            { email: ride.driverEmail },
            { $inc: { driverCredits: driverCreditsEarned } }
        );
    }

    for (const booking of acceptedBookings) {
        await Ride.findOneAndUpdate(
            { _id: rideId, "bookings._id": booking._id },
            {
                $set: {
                    "bookings.$.creditsEarned": passengerCreditsEarned,
                    "bookings.$.emissionSavedKg": emissionSavedPerPassenger
                }
            }
        );
        if (booking.passengerEmail) {
            await User.findOneAndUpdate(
                { email: booking.passengerEmail },
                { $inc: { passengerCredits: passengerCreditsEarned, totalEmissionSavedKg: emissionSavedPerPassenger } }
            );
        }
    }

    io.emit('rideCompleted', {
        rideId,
        driverName: ride.driverName,
        driverCreditsEarned,
        passengerCreditsEarned,
        emissionSavedPerPassenger,
        totalEmissionSaved,
        acceptedPassengers: acceptedBookings.map(b => b.passengerName)
    });
    io.emit('rideUpdated', updatedRide);

    return { updatedRide, driverCreditsEarned, passengerCreditsEarned, emissionSavedPerPassenger };
}

app.post('/api/rides/start/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const ride = await Ride.findById(id);
        if (!ride) return res.status(404).json({ error: "Ride not found." });
        if (!ride.isFrozen) return res.status(400).json({ error: "Freeze the booking before starting the ride." });
        if (ride.isCompleted) return res.status(400).json({ error: "This ride is already completed." });

        const updatedRide = await Ride.findByIdAndUpdate(id, { $set: { isStarted: true } }, { new: true });
        io.emit('rideStarted', { rideId: id, driverName: ride.driverName });
        res.status(200).json({ success: true, updatedRide });
    } catch (err) {
        console.error("Start ride failed:", err);
        res.status(500).json({ error: "Failed to start ride." });
    }
});

app.post('/api/rides/complete/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const result = await completeRide(id);
        if (!result) return res.status(400).json({ error: "Ride not found or already completed." });
        res.status(200).json({ success: true, ...result });
    } catch (err) {
        console.error("Complete ride failed:", err);
        res.status(500).json({ error: "Failed to complete ride." });
    }
});

io.on('connection', (socket) => {
    console.log(`🔌 SOCKET: Client connected (${socket.id})`);

    socket.on('driverLocation', async ({ rideId, lat, lng }) => {
        try {
            const ride = await Ride.findById(rideId).select('isStarted isCompleted isFrozen endCoordinates date time driverName');
            if (!ride || !ride.isStarted || ride.isCompleted || !ride.isFrozen) return;

            io.emit('driverLocationUpdate', {
                rideId,
                lat,
                lng,
                driverName: ride.driverName
            });

            if (!ride.endCoordinates?.lat || !ride.endCoordinates?.lng) return;
            if (!isAfterBuffer(ride, 30)) return;

            const { haversineDistanceKm } = await import('./services/geoUtils.js');
            const distanceToEnd = haversineDistanceKm(lat, lng, ride.endCoordinates.lat, ride.endCoordinates.lng);

            if (distanceToEnd <= 0.03) {
                console.log(`🏁 Auto-completing ride ${rideId} — driver within ${(distanceToEnd*1000).toFixed(0)}m of destination`);
                await completeRide(rideId);
            }
        } catch (err) {
            console.error('driverLocation handler error:', err.message);
        }
    });

    socket.on('disconnect', () => {
        console.log(`🔌 SOCKET: Client disconnected (${socket.id})`);
    });
});

app.post('/api/users/register', async (req, res) => {
    const { name, email, pin, carModel, carFuelType, carNumber } = req.body;
    if (!name || !email || !pin || !carModel || !carFuelType || !carNumber) {
        return res.status(400).json({ error: 'All fields are required.' });
    }
    if (!email.endsWith('@st.com')) {
        return res.status(400).json({ error: 'Only @st.com emails are allowed.' });
    }
    if (!/^\d{4}$/.test(pin)) {
        return res.status(400).json({ error: 'PIN must be exactly 4 digits.' });
    }
    try {
        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(409).json({ error: 'This email is already registered.' });
        }
        const newUser = new User({ email, name, pin, carModel, carFuelType, carNumber, hasSetProfilePic: true });
        await newUser.save();
        res.status(201).json({ success: true, user: newUser });
    } catch (err) {
        console.error('Registration failed:', err);
        res.status(500).json({ error: 'Registration failed.' });
    }
});

app.post('/api/users/verify-pin', async (req, res) => {
    const { email, pin } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user || !user.pin) {
            return res.status(404).json({ success: false, error: 'User not found.' });
        }
        if (user.pin !== pin) {
            return res.status(401).json({ success: false, error: 'Incorrect PIN.' });
        }
        res.status(200).json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: 'Verification failed.' });
    }
});

app.post('/api/users/init', async (req, res) => {
    const { email } = req.body;
    try {
        let user = await User.findOne({ email });
        if (!user) { user = new User({ email }); await user.save(); }
        res.status(200).json({ user, isFirstTime: !user.hasSetProfilePic });
    } catch (err) {
        res.status(500).json({ error: "Init failed." });
    }
});

app.post('/api/users/update-profile-pic', async (req, res) => {
    const { email, profilePicUrl } = req.body;
    try {
        const user = await User.findOneAndUpdate({ email }, { profilePic: profilePicUrl, hasSetProfilePic: true }, { new: true });
        res.status(200).json({ success: true, user });
    } catch (err) {
        res.status(500).json({ error: "Failed to update profile pic." });
    }
});

app.get('/api/users/leaderboard', async (req, res) => {
    try {
        const topDrivers = await User.find({ driverCredits: { $gt: 0 } })
            .sort({ driverCredits: -1 })
            .limit(10)
            .select('email driverCredits -_id');
        const topPassengers = await User.find({ passengerCredits: { $gt: 0 } })
            .sort({ passengerCredits: -1 })
            .limit(10)
            .select('email passengerCredits -_id');
        res.status(200).json({ topDrivers, topPassengers });
    } catch (err) {
        console.error("Leaderboard fetch failed:", err);
        res.status(500).json({ error: "Failed to load leaderboard." });
    }
});

app.get('/api/users/:email', async (req, res) => {
    try {
        const user = await User.findOne({ email: req.params.email });
        if (!user) return res.status(404).json({ error: "User not found" });
        res.status(200).json(user);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch user data." });
    }
});

app.get('/api/maps/geocode', async (req, res) => {
    let { address, biasLat, biasLng } = req.query;
    if (!address) return res.status(400).json({ error: "Missing address" });
    try {

        const result = USE_OLA_MAPS
            ? await olaMapsService.geocode(address, biasLat, biasLng)
            : await osmService.geocode(address);
        res.status(200).json(result);
    } catch (err) {
        console.error("Geocode processing fallback error:", err);
        res.status(500).json({ error: "Geocode error" });
    }
});

app.get('/api/maps/reverse-geocode', async (req, res) => {
    const { lat, lng } = req.query;
    try {
        const result = USE_OLA_MAPS
            ? await olaMapsService.reverseGeocode(lat, lng)
            : await osmService.reverseGeocode(lat, lng);
        res.status(200).json(result);
    } catch (err) {
        res.status(500).json({ error: "Reverse geocode error" });
    }
});

app.post('/api/maps/optimize-route', async (req, res) => {
    const { shiftType, stops } = req.body;
    try {
        if (USE_OLA_MAPS) {

            const routeResult = await olaMapsService.optimizeRoute(shiftType, stops);
            return res.status(200).json(routeResult);
        } else {
            const result = await osmService.optimizeRoute(shiftType, stops);
            return res.status(200).json(result);
        }
    } catch (err) {
        console.error("Route Optimization internal wrapper fault:", err);
        res.status(500).json({ error: "Optimization error." });
    }
});

httpServer.listen(PORT, () => console.log(`🚀 LIVE ON http://localhost:${PORT} (HTTP + WebSocket)`));