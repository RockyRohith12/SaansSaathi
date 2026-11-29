
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';

describe('SaansSaathi Backend API', () => {

  // 1. Health Check API Tests
  describe('GET /api/health', () => {

    it('should return HTTP 200', async () => {
      const response = await request(app)
        .get('/api/health');

      assert.equal(response.status, 200);
    });

    it('should return the correct application name', async () => {
      const response = await request(app)
        .get('/api/health');

      assert.equal(response.body.application, 'SaansSaathi');
    });

    it('should return success as true', async () => {
      const response = await request(app)
        .get('/api/health');

      assert.equal(response.body.success, true);
    });

    it('should return the expected health message', async () => {
      const response = await request(app)
        .get('/api/health');

      assert.equal(
        response.body.message,
        'Backend is running successfully'
      );
    });

    it('should include security headers', async () => {
      const response = await request(app)
        .get('/api/health');

      assert.ok(response.headers['x-content-type-options']);
      assert.ok(response.headers['x-frame-options']);
    });

    it('should include Content Security Policy header', async () => {
      const response = await request(app)
        .get('/api/health');

      assert.ok(response.headers['content-security-policy']);
    });
  });

  // 2. CORS Configuration Tests
  describe('CORS configuration', () => {

    it('should allow requests from the configured frontend origin', async () => {
      const allowedOrigin =
        process.env.CLIENT_URL || 'http://localhost:5173';

      const response = await request(app)
        .get('/api/health')
        .set('Origin', allowedOrigin);

      assert.equal(
        response.headers['access-control-allow-origin'],
        allowedOrigin
      );
    });

    it('should not grant access to an unauthorized origin', async () => {
      const unauthorizedOrigin =
        'https://unauthorized-example.com';

      const allowedOrigin =
        process.env.CLIENT_URL || 'http://localhost:5173';

      const response = await request(app)
        .get('/api/health')
        .set('Origin', unauthorizedOrigin);

      assert.notEqual(
        response.headers['access-control-allow-origin'],
        unauthorizedOrigin
      );

      assert.equal(
        response.headers['access-control-allow-origin'],
        allowedOrigin
      );
    });
  });

  // 3. Unknown API Route Tests
  describe('Unknown API routes', () => {

    it('should return HTTP 404 for unknown endpoints', async () => {
      const response = await request(app)
        .get('/api/unknown-endpoint');

      assert.equal(response.status, 404);
    });

    it('should return a meaningful error message', async () => {
      const response = await request(app)
        .get('/api/unknown-endpoint');

      assert.equal(response.body.success, false);

      assert.equal(
        response.body.message,
        'API endpoint not found'
      );
    });
  });

  // 4. Request Body Handling Tests
describe('Request body handling', () => {
  it('should reject request bodies larger than 10 KB', async () => {
    const largePayload = {
      message: 'A'.repeat(11 * 1024),
    };

    const response = await request(app)
      .post('/api/ai/chat')
      .send(largePayload);

    assert.equal(response.status, 413);
    assert.equal(response.body.success, false);

    assert.equal(
      response.body.message,
      'Request body exceeds the 10 KB limit'
    );
  });
});


});
