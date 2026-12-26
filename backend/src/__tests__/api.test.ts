import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.AUTH0_DEV_BYPASS = 'true';
});

vi.mock('../services/prowlarr.js', () => ({
  searchProwlarr: vi.fn(),
  getProwlarrIndexers: vi.fn(),
}));

vi.mock('../services/bitmagnet.js', () => ({
  searchBitmagnet: vi.fn(),
  getBitmagnetStatus: vi.fn(),
}));

vi.mock('../services/publicSources.js', () => ({
  searchPublicSources: vi.fn().mockResolvedValue({ results: [], warnings: [] }),
  getPublicSourcesStatus: vi.fn().mockReturnValue([]),
}));

vi.mock('../services/ai.js', () => ({
  classifyTorrentsWithAI: vi.fn(),
}));

import { createApp } from '../app.js';
import { searchProwlarr, getProwlarrIndexers } from '../services/prowlarr.js';
import { searchBitmagnet, getBitmagnetStatus } from '../services/bitmagnet.js';
import { classifyTorrentsWithAI } from '../services/ai.js';

const app = createApp();

describe('FlixSearch API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /health retorna status ok publicamente', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('flixsearch-backend');
  });

  it('GET /api/me retorna perfil autenticado em modo dev bypass', async () => {
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(200);
    expect(res.body.sub).toBe('dev|local-user');
    expect(res.body.permissions).toContain('flixsearch:user');
  });

  it('GET /api/search valida query mínima de 2 caracteres', async () => {
    const res = await request(app).get('/api/search?q=a');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Parâmetros inválidos');
  });

  it('GET /api/search agrega, deduplica por infoHash e ordena por seeders', async () => {
    vi.mocked(searchProwlarr).mockResolvedValue([
      {
        id: 'prowlarr:1',
        title: 'Inception.2010.1080p.BluRay',
        source: 'prowlarr',
        indexer: '1337x',
        size: 2_500_000_000,
        seeders: 120,
        leechers: 15,
        publishDate: '2024-01-01T00:00:00Z',
        category: 'Movies',
        magnetUrl: 'magnet:?xt=urn:btih:abc123',
        downloadUrl: null,
        infoHash: 'ABC123',
        infoUrl: null,
      },
      {
        id: 'prowlarr:2',
        title: 'Inception.2010.2160p.UHD',
        source: 'prowlarr',
        indexer: 'TorrentGalaxy',
        size: 12_000_000_000,
        seeders: 300,
        leechers: 40,
        publishDate: '2024-02-01T00:00:00Z',
        category: 'Movies',
        magnetUrl: 'magnet:?xt=urn:btih:def456',
        downloadUrl: null,
        infoHash: 'DEF456',
        infoUrl: null,
      },
    ]);

    vi.mocked(searchBitmagnet).mockResolvedValue([
      {
        id: 'bitmagnet:abc123',
        title: 'Inception.2010.1080p.BluRay',
        source: 'bitmagnet',
        indexer: 'bitmagnet DHT',
        size: 2_500_000_000,
        seeders: 50,
        leechers: 5,
        publishDate: null,
        category: 'movie',
        magnetUrl: 'magnet:?xt=urn:btih:abc123',
        downloadUrl: null,
        infoHash: 'abc123',
        infoUrl: null,
      },
    ]);

    const res = await request(app).get('/api/search?q=Inception&category=movies');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.warnings).toEqual([]);
    // Ordenado por seeders desc e mantendo o de 120 seeders no hash duplicado
    expect(res.body.results[0].infoHash).toBe('DEF456');
    expect(res.body.results[1].seeders).toBe(120);
  });

  it('GET /api/search retorna resultados parciais se bitmagnet falhar', async () => {
    vi.mocked(searchProwlarr).mockResolvedValue([
      {
        id: 'prowlarr:1',
        title: 'Matrix.1999.1080p',
        source: 'prowlarr',
        indexer: 'YTS',
        size: 1_800_000_000,
        seeders: 80,
        leechers: 10,
        publishDate: null,
        category: 'Movies',
        magnetUrl: 'magnet:?xt=urn:btih:matrix1',
        downloadUrl: null,
        infoHash: 'matrix1',
        infoUrl: null,
      },
    ]);
    vi.mocked(searchBitmagnet).mockRejectedValue(new Error('timeout'));

    const res = await request(app).get('/api/search?q=Matrix');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.warnings).toHaveLength(1);
    expect(res.body.warnings[0]).toContain('bitmagnet indisponível');
  });

  it('GET /api/indexers retorna indexadores do Prowlarr e status do bitmagnet', async () => {
    vi.mocked(getProwlarrIndexers).mockResolvedValue([
      {
        id: 'prowlarr:1',
        name: '1337x',
        source: 'prowlarr',
        protocol: 'torrent',
        enabled: true,
        privacy: 'public',
        categories: ['Movies', 'TV'],
      },
    ]);
    vi.mocked(getBitmagnetStatus).mockResolvedValue({
      id: 'bitmagnet:dht',
      name: 'bitmagnet DHT Crawler',
      source: 'bitmagnet',
      protocol: 'torrent',
      enabled: true,
      privacy: 'public',
      categories: ['Movies'],
    });

    const res = await request(app).get('/api/indexers');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.active).toBe(2);
  });

  it('POST /api/ai/classify valida payload vazio e classifica itens válidos', async () => {
    const badRes = await request(app).post('/api/ai/classify').send({ items: [] });
    expect(badRes.status).toBe(400);

    vi.mocked(classifyTorrentsWithAI).mockResolvedValue({
      provider: '9router',
      fallbackUsed: false,
      attempts: [{ provider: '9router', ok: true }],
      items: [
        {
          id: 'prowlarr:1',
          originalTitle: 'Dune.Part.Two.2024.2160p.WEB-DL.x265',
          cleanTitle: 'Dune: Part Two',
          year: 2024,
          quality: '2160p',
          codec: 'x265',
          audio: null,
          language: 'EN',
          category: 'movies',
          isLikelyFake: false,
          score: 96,
        },
      ],
    });

    const okRes = await request(app)
      .post('/api/ai/classify')
      .send({
        provider: '9router',
        items: [{ id: 'prowlarr:1', title: 'Dune.Part.Two.2024.2160p.WEB-DL.x265' }],
      });

    expect(okRes.status).toBe(200);
    expect(okRes.body.provider).toBe('9router');
    expect(okRes.body.items[0].cleanTitle).toBe('Dune: Part Two');
  });

  it('Retorna 404 para rota desconhecida', async () => {
    const res = await request(app).get('/nao-existe');
    expect(res.status).toBe(404);
  });
});
