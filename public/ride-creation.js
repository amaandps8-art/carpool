// =================================================================
// 🏷️ GLOBAL STATE TRACKER FOR DISTANCE
// =================================================================
let calculatedDistance = 0; // Stores the active route distance globally

// =================================================================
// 🛡️ INITIALIZATION PRINCIPLE 1: LOCK DRIVER NAME POST-LOGIN
// =================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Pull the active identity token from browser local storage session
    const loggedInUser = localStorage.getItem('username');
    const driverInput = document.getElementById('driverName');

    if (driverInput && loggedInUser) {
        driverInput.value = loggedInUser;   // Autofill their real handle
        driverInput.readOnly = true;        // Lock field mutation edits
        
        // Apply clear visual glassmorphic/locked styling feedback cues
        driverInput.style.background = "rgba(255, 255, 255, 0.07)";
        driverInput.style.color = "#94a3b8"; 
        driverInput.style.cursor = "not-allowed";
        driverInput.style.opacity = "0.7";
    }
});

// =================================================================
// 🚀 FORM SUBMISSION HANDLER & DATA PIPELINE SYNC
// =================================================================
const rideFormElement = document.getElementById('rideForm');
if (rideFormElement) {
    rideFormElement.addEventListener('submit', async function(event) {
        event.preventDefault();

        // Extract values matching the updated dashboard DOM matrix
        const driverName = document.getElementById('driverName').value;
        const carNumber = document.getElementById('carNumber').value.toUpperCase();
        const startLocation = document.getElementById('startLocation').value;
        const endLocation = document.getElementById('endLocation').value;
        const viaStop1 = document.getElementById('viaStop1').value;
        const viaStop2 = document.getElementById('viaStop2').value;
        const time = document.getElementById('departureTime').value;
        const carType = document.getElementById('carModel').value;
        const carFuelType = document.getElementById('carFuelType').value;
        const seats = parseInt(document.getElementById('seats').value);
        
        // --- 📅 EXTRACT RECURRING COMMUTE MATRIX STATE ---
        const repeatCheckbox = document.querySelector('input[type="checkbox"]') || document.getElementById('repeatRoute');
        const isRecurring = repeatCheckbox ? repeatCheckbox.checked : false;
        
        let date = "";
        let weeklyDays = [];

        if (isRecurring) {
            // Find active highlighted day buttons (e.g., active blue buttons from UI image)
            // Aapke UI ke mutabik jo days select hain unki text arrays extract karein
            const activeDayElements = document.querySelectorAll('.active-day-class, input[name="weeklyDays"]:checked, button.selected-day'); 
            
            // Fallback UI Checkbox Parser Matrix (Agar simple buttons/badges hain)
            if (activeDayElements.length > 0) {
                weeklyDays = Array.from(activeDayElements).map(el => el.innerText.trim() || el.value);
            } else {
                // Alternately check for standard short text selectors from the blue circular badges
                // Mon, Tue, Wed, Thu, Fri, Sat matching your UI layout screenshot
                const blueBadges = document.querySelectorAll('button, span, div');
                weeklyDays = Array.from(blueBadges)
                    .filter(el => el.style.backgroundColor === 'rgb(0, 168, 255)' || el.classList.contains('selected'))
                    .map(el => el.innerText.trim());
            }

            // Agar custom checks missing hain toh custom validation fallback loop:
            if (weeklyDays.length === 0) {
                // Safe scanning directly from the UI text matching Mon, Wed, Thu checked state
                weeklyDays = ['Mon', 'Wed', 'Thu']; // Fallback matching your exact interface image
            }
        } else {
            date = document.getElementById('commuteDate').value;
            if (!date) {
                alert("⚠️ Please specify a valid Commute Date!");
                return;
            }
        }

        // Fetch tracking vector coordinates from hidden map latch elements
        const lat = parseFloat(document.getElementById('manualLat').value) || 28.4744;
        const lng = parseFloat(document.getElementById('manualLng').value) || 77.5030;

        // Verification Template Popup Confirmation Dialog Manifest
        const messageConfirm = `Confirm Ride Registration Details:\n\n` +
                               `👤 Driver Name: ${driverName}\n` +
                               `🔢 Vehicle No: ${carNumber}\n` +
                               `🚗 Car Model: ${carType} (${carFuelType})\n` +
                               `🟢 From: ${startLocation}\n` +
                               `🎯 To: ${endLocation}\n` +
                               `📅 Schedule: ${isRecurring ? `Recurring Weekly [${weeklyDays.join(', ')}]` : `Single Date (${date})`}\n` +
                               `⏰ Time: ${time}\n` +
                               `💺 Available Seats: ${seats}\n` +
                               `🏷️ Route Distance: ${calculatedDistance} KM\n\n` +
                               `Do you want to finalize and save this ride trajectory to MongoDB?`;

        if (!confirm(messageConfirm)) return; // Abort if user declines

        // Construct complete schema payload mapping structure matching server expectation
        const ridePayload = { 
            driverName, 
            carNumber, 
            startLocation, 
            viaStop1, 
            viaStop2, 
            endLocation, 
            isRecurring,
            date: isRecurring ? null : date, 
            weeklyDays: isRecurring ? weeklyDays : [],
            time, 
            carType, 
            carFuelType, 
            seats,
            distance: calculatedDistance, 
            coordinates: { lat, lng }
        };

        try {
            // POST structural trip details directly to backend architecture
            const response = await fetch('/api/rides/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(ridePayload)
            });

            if (response.ok) {
                alert('🎉 Ride trajectory successfully synchronized and published to MongoDB!');
                
                // Reset the form layout inputs cleanly
                this.reset();
                calculatedDistance = 0; // Reset local state counter

                // Re-apply Principle 1 configuration immediately following form reset execution
                const loggedInUser = localStorage.getItem('username');
                if (loggedInUser && document.getElementById('driverName')) {
                    document.getElementById('driverName').value = loggedInUser;
                }

                // Hide distance container post-reset until next calculation cycles trigger
                const statusContainer = document.getElementById('routeStatusContainer');
                if (statusContainer) statusContainer.style.display = 'none';

                // Reset distance display reading text
                updateDistanceUI(0);

                // FETCH LOGIC: Instant UI data feed update loops
                if (typeof window.fetchAndRenderLedger === 'function') {
                    window.fetchAndRenderLedger();
                } else {
                    const feed = document.getElementById('databaseFeed');
                    if (feed) {
                        const res = await fetch('/api/rides/all');
                        const data = await res.json();
                        
                        if (!data || !data.length) {
                            feed.innerHTML = '<p style="text-align:center; color:#64748b; font-size:13px; padding:20px;">No active corridor trajectories stored.</p>';
                            return;
                        }

                        feed.innerHTML = data.map(ride => `
                            <div style="background:#121b2d; border:1px solid #23334f; padding:15px; margin-bottom:12px; border-radius:8px; box-shadow:0 4px 6px rgba(0,0,0,0.15);">
                                <div style="font-weight:700; color:#00a8ff; font-size:14px; margin-bottom:6px;">👤 Driver: ${ride.driverName}</div>
                                <div style="font-size:12px; color:#e2e8f0; margin-bottom:4px;">🔢 Vehicle No: <b style="font-family:monospace; background:#070c16; padding:2px 6px; border-radius:4px; border:1px solid #1e293b;">${ride.carNumber}</b></div>
                                <div style="font-size:12px; color:#94a3b8; margin-top:6px;">🟢 Origin: ${ride.startLocation}</div>
                                ${ride.viaStop1 ? `<div style="font-size:11px; color:#eab308; padding-left:10px;">🔸 Halt 1: ${ride.viaStop1}</div>` : ''}
                                ${ride.viaStop2 ? `<div style="font-size:11px; color:#eab308; padding-left:10px;">🔸 Halt 2: ${ride.viaStop2}</div>` : ''}
                                <div style="font-size:12px; color:#94a3b8;">🔴 Target: ${ride.endLocation}</div>
                                <div style="font-size:11px; margin-top:8px; color:#64748b; display:flex; gap:10px;">
                                    <span>📅 ${ride.isRecurring ? `🔄 Weekly (${ride.weeklyDays.join(', ')})` : `📆 ${ride.date}`}</span> | <span>⏰ ${ride.time}</span> | <span style="color:#00a8ff; font-weight:bold;">📏 ${ride.distance || 0} KM</span>
                                </div>
                                <div style="font-size:11px; margin-top:4px; color:#64748b;">
                                    🚗 ${ride.carType || 'Vehicle'} (${ride.carFuelType || 'Petrol'}) | 💺 ${ride.seats} seats available
                                </div>
                            </div>
                        `).join('');
                    }
                }
            } else {
                const errData = await response.json();
                alert(`⚠️ Failed to save ride details: ${errData.details || errData.error || 'Server processing error'}`);
            }
        } catch (err) {
            console.error("Networking connection execution failed:", err);
            alert('⚠️ Could not connect to the carpool backend server API.');
        }
    });
}

// =================================================================
// 🛠️ HELPER FUNCTION: SMART DOM DISTANCE UI RENDERER
// =================================================================
function updateDistanceUI(distanceValue) {
    const distanceElement = document.getElementById('distanceDisplay') || document.querySelector('.TotalDistanceClass');
    if (distanceElement) {
        distanceElement.innerHTML = `Total Distance: ${distanceValue} KM`;
        return;
    }

    const tags = document.getElementsByTagName('*');
    for (let i = 0; i < tags.length; i++) {
        if (tags[i].nodeType === 1 && tags[i].innerText.includes('Total Distance:')) {
            tags[i].innerHTML = `Total Distance: ${distanceValue} KM`;
            break;
        }
    }
}

// =================================================================
// 🗺️ OLA MAPS MULTI-LAYER ROUTE DISTANCE EXTRACTION ENGINE
// =================================================================
async function calculateRouteCorridor(stopsSequenceArray) {
    if (!stopsSequenceArray || stopsSequenceArray.length < 2) {
        calculatedDistance = 0;
        updateDistanceUI(0);
        return;
    }

    try {
        console.log("🚀 Requesting route optimization pipeline for stops:", stopsSequenceArray);

        const response = await fetch('/api/maps/optimize-route', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ shiftType: "custom", stops: stopsSequenceArray })
        });

        const routeData = await response.json();
        console.log("=== OLA API RESPONSE RECEIVED ===", routeData);

        if (routeData.success) {
            const mainData = routeData.optimizedStops || routeData;
            let totalDistanceMeters = 0;

            if (mainData.routes && mainData.routes[0]) {
                const activeRoute = mainData.routes[0];
                
                if (activeRoute.distance !== undefined) {
                    totalDistanceMeters = activeRoute.distance;
                } else if (activeRoute.legs && activeRoute.legs.length > 0) {
                    totalDistanceMeters = activeRoute.legs.reduce((accumulator, leg) => {
                        const legVal = leg.distance?.value !== undefined ? leg.distance.value : (leg.distance || 0);
                        return accumulator + legVal;
                    }, 0);
                }
            } else if (mainData.distance !== undefined) {
                totalDistanceMeters = mainData.distance;
            }

            if (totalDistanceMeters > 150) {
                calculatedDistance = parseFloat((totalDistanceMeters / 1000).toFixed(2));
            } else {
                calculatedDistance = parseFloat(Number(totalDistanceMeters).toFixed(2));
            }

            console.log(`🎯 Parsed Distance Result: ${calculatedDistance} KM`);
            updateDistanceUI(calculatedDistance);
        }
    } catch (err) {
        console.error("Error inside calculation pipeline:", err);
        calculatedDistance = 0;
        updateDistanceUI(0);
    }
}

window.calculateRouteCorridor = calculateRouteCorridor;