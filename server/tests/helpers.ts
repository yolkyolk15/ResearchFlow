import request from 'supertest';
import { app } from '../src/index';

export const getAuthToken = async () => {
  const email = `user_${Date.now()}_${Math.random()}@test.com`;
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      email,
      password: 'password123',
      name: 'Test User'
    });
  return res.body.token;
};
