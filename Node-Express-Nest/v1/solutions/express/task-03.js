const express = require('express');
const PORT = 4003;

class AppError extends Error {
    constructor(message, statusCode = 500) {
        super(message);
        this.statusCode = statusCode;
    }
}

function createApp() {
    const app = express();

    app.get("/ok", (req, res) => {
        return res.json({ success: true, message: "Everything is fine" })
    });

    app.get("/error/sync", (req, res) => {
        throw new Error("Something went wrong")
    })

    app.get("/error/async", async (req, res) => {
        throw new Error("Async failure");
    })

    app.get("/error/custom", (req, res) => {
        throw new AppError("Resource not found", 404);
    })

    app.use(timeErrorMiddleware);

    return app;
}

function timeErrorMiddleware(err, req, res, next) {
    const resultError = {
        status: err.statusCode || 500,
        message: err.message || "Internal Server Error",
        timestamp: new Date().toISOString()
    }
    return res.status(resultError.status).json(resultError);
}

if (require.main === module) {
    const app = createApp();
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}


module.exports = createApp;