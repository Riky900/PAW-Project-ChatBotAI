import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { bacaCommand, tanganiPesan } = require('../../../handler/botCommandHandler');
const { calculatePercentile, recordRequest, getMetricsSummary, resetMetrics } = require('../../../utils/metrics');

describe('handler/botCommandHandler', () => {
  afterEach(() => vi.restoreAllMocks());

  it('bacaCommand mengekstrak command dengan benar', () => {
    expect(bacaCommand('/stok')).toBe('stok');
    expect(bacaCommand('/pesanan@nama_bot arg')).toBe('pesanan');
    expect(bacaCommand('pesan biasa')).toBeNull();
  });

  it('tanganiPesan membalas /bantuan', async () => {
    const kirim = vi.fn().mockResolvedValue(true);
    const balasan = await tanganiPesan({ text: '/bantuan', chat: { id: 12345 } }, { kirim });
    expect(balasan).toContain('/stok');
    expect(kirim).toHaveBeenCalledOnce();
  });

  it('tanganiPesan menolak command tidak dikenal', async () => {
    const kirim = vi.fn().mockResolvedValue(true);
    const balasan = await tanganiPesan({ text: '/asal', chat: { id: 12345 } }, { kirim });
    expect(balasan).toContain('Perintah tidak dikenal');
  });
});

describe('utils/metrics', () => {
  it('menghitung persentil p50, p95, p99 dan total request dengan akurat', () => {
    resetMetrics();
    for (let i = 1; i <= 100; i++) {
      recordRequest(i <= 95 ? 200 : 500, i);
    }
    const summary = getMetricsSummary();
    expect(summary.total_requests).toBe(100);
    expect(summary.error_5xx).toBe(5);
    expect(summary.http_status['200']).toBe(95);
    expect(summary.latency_ms.p50).toBe(50);
    expect(summary.latency_ms.p95).toBe(95);
    expect(summary.latency_ms.p99).toBe(99);
    expect(calculatePercentile([], 50)).toBe(0);
  });
});
