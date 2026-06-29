# 🧠 Corporate Carpool Knowledge Base (KB)

This document serves as the single source of truth for the ST Workspace Carpool platform. It breaks down the current project state against strict organizational constraints: **Corporate Trust & Security, Privacy & Employee Safety, Route Optimization & Shifts, and Non-Commercial Incentivization.**

---

## 📂 MODULE 1: Authentication & User Initialization (`welcome.html`, API: `/api/users/init`)

* **Technical Summary:** 
  The entry point of the app currently uses a hardcoded, client-side prototype database (`prototypeDatabase` in `welcome.html`) mapping emails to 4-digit OTPs. Upon entering the correct OTP, the client sets a `localStorage` identifier (`current_user`) and triggers a `POST /api/users/init` request to MongoDB to create the user document if it doesn't exist, followed by a profile picture setup.
* **Data Schema & State Rules:** 
  - `User` Mongoose Schema: `{ email: String (unique), profilePic: String, hasSetProfilePic: Boolean }`
  - State Transitions: `UNREGISTERED` -> `INIT (OTP Validated)` -> `PROFILE_PIC_SET` -> `DASHBOARD_ACCESS`.
* **Current Limitations/Gaps:**
  - **Gap (Security):** The "OTP" is hardcoded in the frontend JavaScript, exposing all user credentials in plain text. There is no real backend authentication middleware (e.g., JWT, session tokens), meaning API endpoints are fully unprotected and can be called by anyone.
  - **Gap (Trust):** No integration with ST's Active Directory or corporate SSO. 
* **Extension Points (For Future Changes):**
  - **SSO Integration:** Replace the OTP form in `welcome.html` with an MSAL.js (Microsoft Authentication Library) or OAuth2 redirect for corporate SSO.
  - **Backend Auth:** Modify `server.js` to implement an Express middleware `verifyToken(req, res, next)` to protect all `/api/rides/*` routes.
* **Regression Risks:** 
  - The `dashboard.html` relies entirely on `localStorage.getItem('current_user')` to determine who is logged in. Replacing the auth system will break the dashboard if a secure session/JWT isn't correctly mapped back to the user's email.

---

## 📂 MODULE 2: Ride Broadcast & Matching Engine (`dashboard.html`, API: `/api/rides/create`, `/api/rides/all`)

* **Technical Summary:** 
  Drivers can broadcast a ride specifying their route (start, via 1, via 2, end) and vehicle details. These are saved to MongoDB. Seekers can view these rides in a live feed, which polls the server via `setInterval(fetchAndRenderLedger, 2000)`. Filtering happens entirely *client-side* using JavaScript `.filter()` and `.sort()` on the `window.allLoadedRides` array.
* **Data Schema & State Rules:** 
  - `Ride` Mongoose Schema: `{ driverName, carNumber, startLocation, viaStop1, viaStop2, endLocation, date, time, carType, fuelType, seats, notifications[], bookings[] }`
* **Current Limitations/Gaps:**
  - **Gap (Route Optimization):** Matching is purely text-based substring matching (e.g., typing "Pari Chowk" searches for the string "Pari Chowk"). It lacks geospatial (Lat/Lng) proximity matching or shift-time clustering.
  - **Gap (Privacy):** Residential start locations and vehicle plate numbers are immediately visible to all users on the network before a booking is approved.
  - **Gap (Incentivization):** No mechanism exists to calculate distance, track shared fuel costs, or award "green credits".
* **Extension Points (For Future Changes):**
  - **Geo-Hashing:** In `server.js`, modify `rideSchema` to include GeoJSON points `[longitude, latitude]`. Use MongoDB's `$near` operator for actual proximity matching.
  - **Masking:** Modify `GET /api/rides/all` in `server.js` to omit `carNumber` and exact `startLocation` from the payload unless the requesting user has an `Accepted` booking status on that specific ride.
* **Regression Risks:** 
  - Modifying the payload structure of `GET /api/rides/all` will break the `filterRidesLocally()` and `renderRideCards()` functions in `dashboard.html`, which strictly expect the current field names.

---

## 📂 MODULE 3: Booking & Notification Lifecycle (`dashboard.html`, API: `/api/rides/book`, `/api/rides/action`)

* **Technical Summary:** 
  Seekers request seats via `POST /api/rides/book/:id`, which embeds a sub-document into the `Ride.bookings` array with status `Pending` and pushes a raw string into `Ride.notifications`. The driver polls this data and can `POST /api/rides/action` to transition the booking state to `Accepted` (decrementing available seats) or `Rejected`.
* **Data Schema & State Rules:** 
  - Sub-document State: `Pending` -> `Accepted` (Seats - 1) OR `Rejected`.
  - Seat logic: Seats are decremented via `$inc: { seats: -1 }` only upon `Accept`.
* **Current Limitations/Gaps:**
  - **Gap (Privacy/Safety):** There is no internal messaging or SOS hook attached to a confirmed ride. Users have no way to communicate pickup specifics securely without sharing phone numbers off-platform.
  - **Gap (Architecture):** Polling the database every 2 seconds (`setInterval(fetchAndRenderLedger, 2000)`) is highly inefficient and will crash the database at scale.
  - **Gap (Race Conditions):** Multiple users booking the last seat simultaneously could result in negative seat counts because there is no atomic check preventing booking when `seats == 0`.
* **Extension Points (For Future Changes):**
  - **WebSockets:** Replace the 2-second HTTP polling interval in `dashboard.html` with `Socket.io` to push notifications from `server.js` only when state changes occur.
  - **SOS Hooks:** Add a `POST /api/rides/sos` endpoint that triggers an immediate email/SMS to ST Corporate Security using the ride's current inferred location.
* **Regression Risks:** 
  - The notification rendering logic (`compileDriverNotifications`) parses exact raw string matches from the `notifications` array to trigger the Accept/Reject buttons. Modifying how notification strings are generated in the backend will completely break the driver's ability to accept riders.
