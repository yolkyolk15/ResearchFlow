import request from 'supertest';
import { app } from '../src/index';
import { getAuthToken } from './helpers';

describe('Project API', () => {
  let token: string;

  beforeAll(async () => {
    token = await getAuthToken();
  });

  it('should create a new project', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Test Project',
        category: 'HORIZONTAL',
        role: 'LEADER',
        totalFund: 100000,
        status: 'ACTIVE'
      });
    
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Test Project');
  });

  it('should get all projects', async () => {
    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.pagination).toBeDefined();
  });

  it('should batch delete projects', async () => {
    // Create two projects
    const p1 = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Batch P1', category: 'HORIZONTAL', role: 'LEADER', totalFund: 100, status: 'ACTIVE' });
    
    const p2 = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Batch P2', category: 'HORIZONTAL', role: 'LEADER', totalFund: 100, status: 'ACTIVE' });

    const ids = [p1.body.id, p2.body.id];

    const res = await request(app)
      .post('/api/projects/batch-delete')
      .set('Authorization', `Bearer ${token}`)
      .send({ ids });

    expect(res.status).toBe(200);
    expect(res.body.message).toContain('deleted');

    // Verify deletion
    const check = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${token}`);
    
    const deleted = check.body.data.filter((p: any) => ids.includes(p.id));
    expect(deleted.length).toBe(0);
  });
});
