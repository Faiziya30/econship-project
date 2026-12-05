require('dotenv').config();
const http = require('http');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('Set JWT_SECRET in server/.env before running this script.');

const token = jwt.sign({ customerId: "692f53d46930aa63121c63f0", role: "merchant" }, JWT_SECRET);
// Note: Role should ideally be 'merchant' or 'admin' for performing actions?
// Logic checks are inside performAction? No, it just checks params.
// Wait, middleware auth() checks role if passed. 
// Step 23 route: router.post("/:merchantId/customers/:customerId/action", auth(), performAction);
// auth() with no args just verifies token.

const data = JSON.stringify({
    action: "approve",
    reason: "Debugging action failure"
});

const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/merchants/demo-store/customers/692f53d46930aa63121c63f0/action',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length,
        'Authorization': `Bearer ${token}`
    }
};

const req = http.request(options, (res) => {
    let body = '';
    res.on('data', chunk => body += chunk);
    res.on('end', () => {
        const logger = require('./middleware/logger');
        logger.info({ status: res.statusCode, body }, 'Debug action response');
    });
});

req.on('error', error => {
    const logger = require('./middleware/logger');
    logger.error({ error }, 'Request error');
});

req.write(data);
req.end();
