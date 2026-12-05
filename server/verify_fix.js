require('dotenv').config();
const jwt = require('jsonwebtoken');
const http = require('http');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('Set JWT_SECRET in server/.env before running this script.');

const token = jwt.sign({ customerId: "692f53d46930aa63121c63f0", role: "customer" }, JWT_SECRET);
const logger = require('./middleware/logger');

const data = JSON.stringify({
    items: [{ productId: "test-prod", name: "Test Item Verification", price: 100, qty: 1 }],
    amount: 100,
    paymentOption: "pay_now"
    // No merchantId - testing default
});

const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/orders',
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
        logger.info({ statusCode: res.statusCode }, 'Order Response Code');
        try {
            const json = JSON.parse(body);
            if(json.order && json.order.merchantId === 'demo-store') {
                logger.info("SUCCESS: Order created with merchantId 'demo-store'");
            } else {
                logger.warn({ merchantId: json.order ? json.order.merchantId : undefined, body }, "FAILURE: unexpected merchantId");
            }
        } catch(e) {
            logger.error({ body }, 'Error parsing response');
        }
    });
});

req.on('error', error => {
    logger.error({ error }, 'Request error');
});

req.write(data);
req.end();
