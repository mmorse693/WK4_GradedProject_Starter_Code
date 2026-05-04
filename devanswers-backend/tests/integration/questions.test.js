import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { beforeEach, describe, expect, it } from 'vitest';

import '../setup.js';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Tag from '../../src/models/Tag.js';
import Question from '../../src/models/Question.js';
import Answer from '../../src/models/Answer.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.NODE_ENV = 'test';

const createUserAndToken = async ({ isAdmin = false } = {}) => {
  const user = await User.create({
    name: isAdmin ? 'Admin User' : 'Regular User',
    email: `${new mongoose.Types.ObjectId()}@example.com`,
    password: 'password123',
    isAdmin,
  });

  const token = jwt.sign(
    { id: user._id.toString(), isAdmin: user.isAdmin },
    process.env.JWT_SECRET
  );

  return { user, token };
};

describe('Questions API integration', () => {
  beforeEach(async () => {
    await Promise.all([
      Answer.deleteMany({}),
      Question.deleteMany({}),
      Tag.deleteMany({}),
      User.deleteMany({}),
    ]);
  });

  describe('GET /api/questions', () => {
    it('returns all questions with answer counts', async () => {
      const { user } = await createUserAndToken();
      const tag = await Tag.create({ name: 'nodejs' });
      const question = await Question.create({
        title: 'How to test Express API?',
        description: 'Need help writing integration tests.',
        tags: [tag._id],
        author: user._id,
      });

      await Answer.create({
        questionId: question._id,
        answerText: 'Use Supertest with Vitest.',
        author: user._id,
      });

      const response = await request(app).get('/api/questions');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Questions fetched successfully');
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].title).toBe('How to test Express API?');
      expect(response.body.data[0].answerCount).toBe(1);
    });

    it('returns an empty array when there are no questions', async () => {
      const response = await request(app).get('/api/questions');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual([]);
    });
  });

  describe('GET /api/questions/:id', () => {
    it('returns a question by id and increments views', async () => {
      const { user } = await createUserAndToken();
      const question = await Question.create({
        title: 'Question by id',
        description: 'Find me by id.',
        tags: [],
        author: user._id,
      });

      const response = await request(app).get(`/api/questions/${question._id}`);
      const updated = await Question.findById(question._id);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Question fetched successfully');
      expect(response.body.data._id.toString()).toBe(question._id.toString());
      expect(response.body.data.answerCount).toBe(0);
      expect(updated.views).toBe(1);
    });

    it('returns 404 for a non-existent question id', async () => {
      const missingId = new mongoose.Types.ObjectId();

      const response = await request(app).get(`/api/questions/${missingId}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Question not found');
    });
  });

  describe('POST /api/questions', () => {
    it('creates a question for an authenticated user', async () => {
      const { user, token } = await createUserAndToken();
      const tag = await Tag.create({ name: 'testing' });

      const payload = {
        title: 'Create question endpoint',
        description: 'Does this endpoint create data?',
        tags: [tag._id.toString()],
      };

      const response = await request(app)
        .post('/api/questions')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Question created successfully');
      expect(response.body.data.title).toBe(payload.title);
      expect(response.body.data.author.toString()).toBe(user._id.toString());
    });

    it('returns 401 when no auth token is provided', async () => {
      const response = await request(app)
        .post('/api/questions')
        .send({ title: 'x', description: 'y', tags: [] });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('No token provided, authorization denied.');
    });
  });

  describe('PUT /api/questions/:id', () => {
    it('updates a question for the author', async () => {
      const { user, token } = await createUserAndToken();
      const question = await Question.create({
        title: 'Old title',
        description: 'Old description',
        tags: [],
        author: user._id,
      });

      const response = await request(app)
        .put(`/api/questions/${question._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'New title' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Question updated successfully');
      expect(response.body.data.title).toBe('New title');
    });

    it('returns 403 when a different non-admin user updates', async () => {
      const { user } = await createUserAndToken();
      const { token: otherToken } = await createUserAndToken();
      const question = await Question.create({
        title: 'Protected title',
        description: 'Protected description',
        tags: [],
        author: user._id,
      });

      const response = await request(app)
        .put(`/api/questions/${question._id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ title: 'Hacked title' });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Not authorized to update this question');
    });
  });

  describe('DELETE /api/questions/:id', () => {
    it('deletes a question and its answers for the author', async () => {
      const { user, token } = await createUserAndToken();
      const question = await Question.create({
        title: 'Delete me',
        description: 'Delete me too',
        tags: [],
        author: user._id,
      });

      await Answer.create({
        questionId: question._id,
        answerText: 'Will be removed with question',
        author: user._id,
      });

      const response = await request(app)
        .delete(`/api/questions/${question._id}`)
        .set('Authorization', `Bearer ${token}`);

      const deletedQuestion = await Question.findById(question._id);
      const remainingAnswers = await Answer.find({ questionId: question._id });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Question deleted successfully');
      expect(deletedQuestion).toBeNull();
      expect(remainingAnswers).toHaveLength(0);
    });

    it('returns 403 when deleting another user question as non-admin', async () => {
      const { user } = await createUserAndToken();
      const { token: otherToken } = await createUserAndToken();
      const question = await Question.create({
        title: 'Not yours',
        description: 'Cannot delete this',
        tags: [],
        author: user._id,
      });

      const response = await request(app)
        .delete(`/api/questions/${question._id}`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Not authorized to delete this question');
    });
  });

  describe('POST /api/questions/:id/upvote', () => {
    it('upvotes a question for an authenticated user', async () => {
      const { user } = await createUserAndToken();
      const { token: voterToken, user: voter } = await createUserAndToken();
      const question = await Question.create({
        title: 'Vote me up',
        description: 'Need upvotes',
        tags: [],
        author: user._id,
      });

      const response = await request(app)
        .post(`/api/questions/${question._id}/upvote`)
        .set('Authorization', `Bearer ${voterToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Question upvoted successfully');
      expect(response.body.data.voteCount).toBe(1);
      expect(response.body.data.upvotes).toContain(voter._id.toString());
    });

    it('returns 500 for non-existent question upvote', async () => {
      const { token } = await createUserAndToken();
      const missingId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .post(`/api/questions/${missingId}/upvote`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Document not found');
    });
  });

  describe('POST /api/questions/:id/downvote', () => {
    it('downvotes a question for an authenticated user', async () => {
      const { user } = await createUserAndToken();
      const { token: voterToken, user: voter } = await createUserAndToken();
      const question = await Question.create({
        title: 'Vote me down',
        description: 'Need downvotes',
        tags: [],
        author: user._id,
      });

      const response = await request(app)
        .post(`/api/questions/${question._id}/downvote`)
        .set('Authorization', `Bearer ${voterToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Question downvoted successfully');
      expect(response.body.data.voteCount).toBe(-1);
      expect(response.body.data.downvotes).toContain(voter._id.toString());
    });

    it('returns 401 when downvoting without auth token', async () => {
      const questionId = new mongoose.Types.ObjectId();

      const response = await request(app).post(`/api/questions/${questionId}/downvote`);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('No token provided, authorization denied.');
    });
  });

  describe('GET /api/questions/:questionId/answers', () => {
    it('returns answers for a question', async () => {
      const { user } = await createUserAndToken();
      const question = await Question.create({
        title: 'Question with answers',
        description: 'Need answer list',
        tags: [],
        author: user._id,
      });

      await Answer.create({
        questionId: question._id,
        answerText: 'First answer',
        author: user._id,
      });

      const response = await request(app).get(`/api/questions/${question._id}/answers`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Answers fetched successfully');
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].answerText).toBe('First answer');
    });

    it('returns 500 for an invalid question id format', async () => {
      const response = await request(app).get('/api/questions/not-an-id/answers');

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/questions/:questionId/answers', () => {
    it('creates an answer for an authenticated user', async () => {
      const { user, token } = await createUserAndToken();
      const question = await Question.create({
        title: 'Answer me',
        description: 'Create answer endpoint',
        tags: [],
        author: user._id,
      });

      const response = await request(app)
        .post(`/api/questions/${question._id}/answers`)
        .set('Authorization', `Bearer ${token}`)
        .send({ answerText: 'This is an answer' });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Answer created successfully');
      expect(response.body.data.answerText).toBe('This is an answer');
      expect(response.body.data.questionId.toString()).toBe(question._id.toString());
    });

    it('returns 404 when creating answer for non-existent question', async () => {
      const { token } = await createUserAndToken();
      const missingId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .post(`/api/questions/${missingId}/answers`)
        .set('Authorization', `Bearer ${token}`)
        .send({ answerText: 'No question' });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Question not found');
    });
  });
});
