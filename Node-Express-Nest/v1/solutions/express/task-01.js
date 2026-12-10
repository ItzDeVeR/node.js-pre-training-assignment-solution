const express = require('express');
const PORT = 3000;

function createApp() {
    const app = express();

    app.use(logger);
    app.use(timer);
    app.use(headerInjector);

    app.get('/', (req, res) => {
        const message = 'Hello, World!';
        return res.json({ message });
    });

    app.get('/about', (req, res) => {
        return res.json({ name: 'Test-App', version: '1.0.0' })
    })

    app.get('/sequence', (req, res) => {
        const executionLog = req.executionLog;
        return res.json({ executionLog });
    })

    return app;
}

function logger(req, res, next) {
    if (!req.executionLog) {
        req.executionLog = [];
    }
    req.executionLog.push('logger');
    console.log({ method: req.method, path: req.path, date: new Date().toISOString() });
    next();
}

function timer(req, res, next) {
    req.startTime = Date.now();
    const startTime = req.startTime;
    req.executionLog.push('timer');

    res.on('finish', () => {
        const finish = Date.now() - startTime;
        console.log(finish);
    });

    next();
}

function headerInjector(req, res, next) {
    res.set('X-Powered-By-Course', 'node-express-nest');
    req.executionLog.push('headerInjector');

    next();
}

if (require.main === module) {
    const app = createApp();
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}

module.exports = createApp;