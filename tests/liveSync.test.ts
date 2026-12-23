import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { createApiApp } from '../backend/src/app.js';
import { db } from '../backend/src/store/db.js';
import {
  DATA_CHANGED_EVENT,
  emitDataChanged,
  resetLiveSyncStateForTests,
  subscribeDataChanged,
} from '../frontend/src/utils/liveSync.js';

test('liveSync DOM event bus dispatches and deduplicates revision-based SSE notifications cleanly', () => {
  resetLiveSyncStateForTests();
  const fakeWindow = new EventTarget();
  const received: Array<{ source?: string; revision?: number }> = [];

  const unsubscribe = subscribeDataChanged(
    (detail: { source?: string; revision?: number }) => {
      received.push(detail);
    },
    { target: fakeWindow }
  );

  // Regular mutation emits immediately
  assert.equal(emitDataChanged({ source: 'mutation', path: '/students' }, { broadcast: false, target: fakeWindow }), true);
  // First SSE revision emits
  assert.equal(emitDataChanged({ source: 'sse', revision: 10 }, { broadcast: false, target: fakeWindow }), true);
  // Duplicate SSE revision is deduplicated
  assert.equal(emitDataChanged({ source: 'sse', revision: 10 }, { broadcast: false, target: fakeWindow }), false);
  // Higher SSE revision emits
  assert.equal(emitDataChanged({ source: 'sse', revision: 11 }, { broadcast: false, target: fakeWindow }), true);

  assert.equal(received.length, 3);
  assert.equal(received[0].source, 'mutation');
  assert.equal(received[1].revision, 10);
  assert.equal(received[2].revision, 11);
  assert.equal(DATA_CHANGED_EVENT, 'lumen:data-changed');

  unsubscribe();
  emitDataChanged({ source: 'mutation' }, { broadcast: false, target: fakeWindow });
  assert.equal(received.length, 3);
});

test('GET /api/events streams initial connected revision and pushes data-changed when academy.db updates', async () => {
  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  let createdBatchId = '';
  let sseReq: http.ClientRequest | undefined;

  try {
    const chunks: string[] = [];
    await new Promise<void>((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}/api/events`, (res) => {
        assert.equal(res.statusCode, 200);
        assert.match(String(res.headers['content-type']), /text\/event-stream/);
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          chunks.push(chunk);
          const combined = chunks.join('');
          if (combined.includes('event: connected') && !createdBatchId) {
            const b = db.create('batches', { name: 'SSE Live Sync Probe Batch' }, 'bat');
            createdBatchId = b.id;
          }
          if (combined.includes('event: data-changed')) {
            resolve();
          }
        });
        res.on('error', reject);
      });
      req.on('error', reject);
      sseReq = req;
    });

    const fullStream = chunks.join('');
    assert.match(fullStream, /event: connected/);
    assert.match(fullStream, /event: data-changed/);
  } finally {
    sseReq?.destroy();
    if (createdBatchId) {
      db.remove('batches', createdBatchId);
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
