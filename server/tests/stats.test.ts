import request from 'supertest';
import { app } from '../src/index';
import { getAuthToken } from './helpers';

describe('Stats API', () => {
  let token: string;

  beforeAll(async () => {
    token = await getAuthToken();
    
    // Create some data
    await request(app)
      .post('/api/papers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Stats Paper',
        authors: 'Me',
        status: 'PUBLISHED',
        year: 2024,
        if: 10.0
      });
      
    await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Stats Project',
        category: 'HORIZONTAL',
        role: 'LEADER',
        totalFund: 50000,
        status: 'ACTIVE'
      });
  });

  it('should get dashboard stats', async () => {
    const res = await request(app)
      .get('/api/stats')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('overview');
    expect(res.body).toHaveProperty('trends');
    expect(res.body.overview.totalPapers).toBeGreaterThanOrEqual(1);
    expect(res.body.overview.totalProjects).toBeGreaterThanOrEqual(1);
  });
});
