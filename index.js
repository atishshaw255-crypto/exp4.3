const express = require('express');
const app = express();
const port = 3000;

const LOCK_EXPIRATION_MS = 60000; 

app.use(express.json()); 

const seats = {
    "1": { status: "available", lock: null },
    "2": { status: "available", lock: null },
    "3": { status: "available", lock: null },
    "4": { status: "available", lock: null },
    "5": { status: "available", lock: null },
};

const cleanupExpiredLocks = () => {
    const now = Date.now();
    for (const seatId in seats) {
        const seat = seats[seatId];
        
        if (seat.status === 'locked' && seat.lock && seat.lock.expiresAt < now) {
            seat.status = 'available';
            seat.lock = null;
        }
    }
};

setInterval(cleanupExpiredLocks, 5000); 

app.get('/seats', (req, res) => {
    cleanupExpiredLocks(); 
    
    const seatsStatus = {};
    for (const id in seats) {
        seatsStatus[id] = { status: seats[id].status };
    }
    
    res.status(200).json(seatsStatus);
});

app.post('/lock/:seatId/:userId', (req, res) => {
    const seatId = req.params.seatId;
    const userId = req.params.userId; 
    const seat = seats[seatId];

    if (!seat) {
        return res.status(404).json({ message: `Seat ${seatId} not found.` });
    }
    
    if (seat.status === 'booked') {
        return res.status(409).json({ message: `Seat ${seatId} is already booked.` });
    }
    
    if (seat.status === 'locked') {
        cleanupExpiredLocks();
        if (seat.status === 'locked') {
            return res.status(409).json({ message: `Seat ${seatId} is already locked by another user.` });
        }
    }

    seat.status = 'locked';
    seat.lock = {
        userId: userId,
        expiresAt: Date.now() + LOCK_EXPIRATION_MS
    };

    res.status(200).json({ 
        message: `Seat ${seatId} locked successfully. Confirm within ${LOCK_EXPIRATION_MS / 1000} seconds.` 
    });
});


app.post('/confirm/:userId', (req, res) => {
    const { seatId } = req.body;
    const userId = req.params.userId;
    const seat = seats[seatId];

    if (!seat) {
        return res.status(404).json({ message: `Seat ${seatId} not found.` });
    }

    if (seat.status !== 'locked' || !seat.lock) {
        return res.status(400).json({ message: "Seat is not locked and cannot be booked" });
    }
    
    if (seat.lock.userId !== userId) {
        return res.status(403).json({ message: "Lock held by another user. Cannot confirm." });
    }

    if (seat.lock.expiresAt < Date.now()) {
        cleanupExpiredLocks();
        return res.status(400).json({ message: "Lock expired. Please try locking the seat again." });
    }

    seat.status = 'booked';
    seat.lock = null;
    
    res.status(200).json({ message: `Seat ${seatId} booked successfully!` });
});


app.listen(port, () => {});