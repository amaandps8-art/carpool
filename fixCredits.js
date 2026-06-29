import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/st_carpool";

const userSchema = new mongoose.Schema({
    email: String,
    driverCredits: Number,
    passengerCredits: Number,
    totalEmissionSavedKg: Number
});

const rideSchema = new mongoose.Schema({
    driverCreditsEarned: Number,
    totalEmissionSavedKg: Number,
    bookings: [{
        creditsEarned: Number,
        emissionSavedKg: Number
    }]
});

const User = mongoose.model('User', userSchema);
const Ride = mongoose.model('Ride', rideSchema);

async function cleanUp() {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Fix User credits — round to 2dp
    const users = await User.find({});
    let userFixed = 0;
    for (const user of users) {
        await User.findByIdAndUpdate(user._id, {
            $set: {
                driverCredits: parseFloat((user.driverCredits || 0).toFixed(2)),
                passengerCredits: parseFloat((user.passengerCredits || 0).toFixed(2)),
                totalEmissionSavedKg: parseFloat((user.totalEmissionSavedKg || 0).toFixed(3))
            }
        });
        userFixed++;
    }
    console.log(`Fixed ${userFixed} user records`);

    // Fix Ride credits and booking credits
    const rides = await Ride.find({});
    let rideFixed = 0;
    for (const ride of rides) {
        const updatedBookings = (ride.bookings || []).map(b => ({
            ...b.toObject(),
            creditsEarned: parseFloat((b.creditsEarned || 0).toFixed(2)),
            emissionSavedKg: parseFloat((b.emissionSavedKg || 0).toFixed(3))
        }));

        await Ride.findByIdAndUpdate(ride._id, {
            $set: {
                driverCreditsEarned: parseFloat((ride.driverCreditsEarned || 0).toFixed(2)),
                totalEmissionSavedKg: parseFloat((ride.totalEmissionSavedKg || 0).toFixed(3)),
                bookings: updatedBookings
            }
        });
        rideFixed++;
    }
    console.log(`Fixed ${rideFixed} ride records`);

    console.log('All done — all credits now stored to 2dp in the database.');
    await mongoose.disconnect();
}

cleanUp().catch(err => {
    console.error('Cleanup failed:', err);
    process.exit(1);
});