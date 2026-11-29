
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import { sendChatMessage } from './aiService.js';

describe('sendChatMessage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends a chat message and returns the AI response', async () => {
    const mockResponse = {
      success: true,
      message: 'Hello! How can I help you?',
      conversationId: 'conversation-123',
    };

    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(mockResponse),
    });

    const result = await sendChatMessage('Hello');

    expect(result).toEqual(mockResponse);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('sends a POST request to the correct endpoint', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
      }),
    });

    await sendChatMessage('What is the current AQI?');

    const [url, options] = fetch.mock.calls[0];

    expect(url).toContain('/api/ai/chat');
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
  });

  it('sends the message in the request body', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
      }),
    });

    await sendChatMessage('Explain PM2.5');

    const options = fetch.mock.calls[0][1];
    const body = JSON.parse(options.body);

    expect(body.message).toBe('Explain PM2.5');
  });

  it('includes conversation ID when provided', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
      }),
    });

    await sendChatMessage(
      'Continue our conversation',
      'conversation-123'
    );

    const body = JSON.parse(fetch.mock.calls[0][1].body);

    expect(body.conversationId).toBe('conversation-123');
  });

  it('includes environmental context when provided', async () => {
    const environmentalContext = {
      aqi: 85,
      location: 'Bengaluru',
    };

    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
      }),
    });

    await sendChatMessage(
      'How is my air quality?',
      null,
      environmentalContext
    );

    const body = JSON.parse(fetch.mock.calls[0][1].body);

    expect(body.environmentalContext).toEqual(
      environmentalContext
    );
  });

  it('omits optional fields when they are not provided', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
      }),
    });

    await sendChatMessage('Hello');

    const body = JSON.parse(fetch.mock.calls[0][1].body);

    expect(body).toEqual({
      message: 'Hello',
    });

    expect(body).not.toHaveProperty('conversationId');
    expect(body).not.toHaveProperty('environmentalContext');
  });

  it('throws an error when the backend returns an unsuccessful response', async () => {
    fetch.mockResolvedValue({
      ok: false,
      json: vi.fn().mockResolvedValue({
        success: false,
        message: 'AI service unavailable',
      }),
    });

    await expect(
      sendChatMessage('Hello')
    ).rejects.toThrow('AI service unavailable');
  });

  it('uses a default error message when the backend provides no message', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: false,
      }),
    });

    await expect(
      sendChatMessage('Hello')
    ).rejects.toThrow('Unable to connect to SaansSaathi AI.');
  });

  it('handles network failures', async () => {
    fetch.mockRejectedValue(
      new Error('Network connection failed')
    );

    await expect(
      sendChatMessage('Hello')
    ).rejects.toThrow('Network connection failed');
  });

  it('handles invalid JSON responses', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(
        new Error('Invalid JSON response')
      ),
    });

    await expect(
      sendChatMessage('Hello')
    ).rejects.toThrow('Invalid JSON response');
  });
});
