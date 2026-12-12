const express = require('express');
const PORT = 4002;

function createApp() {
    const app = express();

    app.get('/users', (req, res) => {
        return res.status(400).json({ success: false, error: 'Not valid id' })
    })

    app.get('/users/:id', validateUserParams, (req, res) => {
        const id = req.validated.id
        const active = req.validated.active;

        return res.json({ success: true, data: { id, active }, message: `User ${id} is ${active ? `active` : `inactive`}` })
    })

    return app;
}

function validateUserParams(req, res, next) {
    const id = Number(req.params.id) || undefined;
    const active = req.query.active;

    if (!/^\d+$/.test(req.params.id) || !Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'Not valid id' });
    }

    if (!active || (active !== "true" && active !== "false")) {
        return res.status(400).json({ success: false, error: 'Not valid param: active' });
    }

    req.validated = {
        id: Number(id),
        active: active === "true" ? true : false
    }

    next();
}

if (require.main === module) {
    const app = createApp();
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}

module.exports = createApp;