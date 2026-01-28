import request from 'supertest';
import { app } from '../src/index';
import { getAuthToken } from './helpers';

describe('Paper API', () => {
  let token: string;

  beforeAll(async () => {
    token = await getAuthToken();
  });

  it('should create a new paper', async () => {
    const res = await request(app)
      .post('/api/papers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Test Paper',
        authors: 'Author A, Author B',
        status: 'PUBLISHED',
        year: 2023,
        if: 5.5,
        quartile: 'Q1'
      });
    
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Test Paper');
  });

  it('should get all papers', async () => {
    const res = await request(app)
      .get('/api/papers')
      .set('Authorization', `Bearer ${token}`);
    
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.pagination).toBeDefined();
  });

  it('should batch delete papers', async () => {
    // Create two papers
    const p1 = await request(app)
      .post('/api/papers')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Batch 1', authors: 'Me', status: 'IN_PREPARATION' });
    
    const p2 = await request(app)
      .post('/api/papers')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Batch 2', authors: 'Me', status: 'IN_PREPARATION' });

    const ids = [p1.body.id, p2.body.id];

    const res = await request(app)
      .post('/api/papers/batch-delete')
      .set('Authorization', `Bearer ${token}`)
      .send({ ids });

    expect(res.status).toBe(200);
    expect(res.body.message).toContain('deleted');

    // Verify deletion
    const check = await request(app)
      .get('/api/papers')
      .set('Authorization', `Bearer ${token}`);
    
    const deleted = check.body.data.filter((p: any) => ids.includes(p.id));
    expect(deleted.length).toBe(0);
  });

  it('should update a paper', async () => {
    // Create one first
    const createRes = await request(app)
      .post('/api/papers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'To Update',
        authors: 'Me',
        status: 'IN_PREPARATION'
      });
    
    const id = createRes.body.id;

    const res = await request(app)
      .put(`/api/papers/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Updated Title'
      });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Updated Title');
  });

  it('should delete a paper', async () => {
    const createRes = await request(app)
      .post('/api/papers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'To Delete',
        authors: 'Me',
        status: 'IN_PREPARATION'
      });
    
    const id = createRes.body.id;

    const res = await request(app)
      .delete(`/api/papers/${id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
  });
});
