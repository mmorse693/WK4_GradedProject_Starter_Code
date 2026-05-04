import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/Question.js', () => ({
  default: {
    find: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
}));

vi.mock('../../../src/models/Answer.js', () => ({
  default: {
    countDocuments: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

vi.mock('../../../src/services/voteService.js', () => ({
  handleVote: vi.fn(),
}));

import Question from '../../../src/models/Question.js';
import Answer from '../../../src/models/Answer.js';
import { handleVote } from '../../../src/services/voteService.js';
import {
  createQuestion,
  deleteQuestion,
  downvoteQuestion,
  getAllQuestions,
  getQuestionById,
  updateQuestion,
  upvoteQuestion,
} from '../../../src/services/questionService.js';

describe('questionService unit tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAllQuestions', () => {
    it('returns questions with computed answerCount', async () => {
      const q1 = { _id: 'q1', title: 'Q1', toObject: () => ({ _id: 'q1', title: 'Q1' }) };
      const q2 = { _id: 'q2', title: 'Q2', toObject: () => ({ _id: 'q2', title: 'Q2' }) };

      const query = {
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockResolvedValue([q1, q2]),
      };
      Question.find.mockReturnValue(query);
      Answer.countDocuments.mockResolvedValueOnce(2).mockResolvedValueOnce(0);

      const result = await getAllQuestions();

      expect(Question.find).toHaveBeenCalledWith({});
      expect(query.populate).toHaveBeenCalledTimes(2);
      expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
      expect(Answer.countDocuments).toHaveBeenCalledTimes(2);
      expect(result).toEqual([
        { _id: 'q1', title: 'Q1', answerCount: 2 },
        { _id: 'q2', title: 'Q2', answerCount: 0 },
      ]);
    });

    it('throws when data access fails', async () => {
      Question.find.mockImplementation(() => {
        throw new Error('DB failure');
      });

      await expect(getAllQuestions()).rejects.toThrow('DB failure');
    });
  });

  describe('getQuestionById', () => {
    it('increments views and returns question with answerCount', async () => {
      const questionDoc = {
        _id: 'q1',
        title: 'Question',
        toObject: () => ({ _id: 'q1', title: 'Question', views: 1 }),
      };

      Question.findByIdAndUpdate.mockReturnValue({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockResolvedValue(questionDoc),
        }),
      });
      Answer.countDocuments.mockResolvedValue(3);

      const result = await getQuestionById('q1');

      expect(Question.findByIdAndUpdate).toHaveBeenCalledWith(
        'q1',
        { $inc: { views: 1 } },
        { new: true }
      );
      expect(Answer.countDocuments).toHaveBeenCalledWith({ questionId: 'q1' });
      expect(result).toEqual({ _id: 'q1', title: 'Question', views: 1, answerCount: 3 });
    });

    it('throws 404 when question is not found', async () => {
      Question.findByIdAndUpdate.mockReturnValue({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockResolvedValue(null),
        }),
      });

      await expect(getQuestionById('missing')).rejects.toMatchObject({
        message: 'Question not found',
        statusCode: 404,
      });
    });
  });

  describe('createQuestion', () => {
    it('creates and returns a question', async () => {
      const payload = {
        title: 'New question',
        description: 'Description',
        tags: ['tag1'],
        author: 'user1',
      };

      Question.create.mockResolvedValue({ _id: 'q1', ...payload });

      const result = await createQuestion(payload);

      expect(Question.create).toHaveBeenCalledWith(payload);
      expect(result).toEqual({ _id: 'q1', ...payload });
    });

    it('throws when create fails', async () => {
      Question.create.mockRejectedValue(new Error('Validation failed'));

      await expect(
        createQuestion({ title: '', description: '', tags: [], author: 'user1' })
      ).rejects.toThrow('Validation failed');
    });
  });

  describe('updateQuestion', () => {
    it('updates allowed fields for the author', async () => {
      const question = {
        author: { toString: () => 'owner1' },
        title: 'Old title',
        description: 'Old description',
        tags: ['a'],
        save: vi.fn().mockResolvedValue(undefined),
      };
      Question.findById.mockResolvedValue(question);

      const result = await updateQuestion('q1', 'owner1', false, {
        title: 'Updated title',
        description: 'Updated description',
        tags: ['b'],
      });

      expect(Question.findById).toHaveBeenCalledWith('q1');
      expect(question.save).toHaveBeenCalledTimes(1);
      expect(result.title).toBe('Updated title');
      expect(result.description).toBe('Updated description');
      expect(result.tags).toEqual(['b']);
    });

    it('throws 404 when question does not exist', async () => {
      Question.findById.mockResolvedValue(null);

      await expect(updateQuestion('q1', 'user1', false, { title: 'x' })).rejects.toMatchObject({
        message: 'Question not found',
        statusCode: 404,
      });
    });

    it('throws 403 for unauthorized user', async () => {
      Question.findById.mockResolvedValue({
        author: { toString: () => 'owner1' },
      });

      await expect(updateQuestion('q1', 'other-user', false, { title: 'x' })).rejects.toMatchObject({
        message: 'Not authorized to update this question',
        statusCode: 403,
      });
    });
  });

  describe('deleteQuestion', () => {
    it('deletes question and related answers when authorized', async () => {
      const question = {
        _id: 'q1',
        author: { toString: () => 'owner1' },
      };
      Question.findById.mockResolvedValue(question);
      Answer.deleteMany.mockResolvedValue({ deletedCount: 2 });
      Question.findByIdAndDelete.mockResolvedValue(question);

      const result = await deleteQuestion('q1', 'owner1', false);

      expect(Answer.deleteMany).toHaveBeenCalledWith({ questionId: 'q1' });
      expect(Question.findByIdAndDelete).toHaveBeenCalledWith('q1');
      expect(result).toBe(question);
    });

    it('throws 404 when question is missing', async () => {
      Question.findById.mockResolvedValue(null);

      await expect(deleteQuestion('q1', 'owner1', false)).rejects.toMatchObject({
        message: 'Question not found',
        statusCode: 404,
      });
    });

    it('throws 403 for unauthorized delete', async () => {
      Question.findById.mockResolvedValue({
        author: { toString: () => 'owner1' },
      });

      await expect(deleteQuestion('q1', 'other-user', false)).rejects.toMatchObject({
        message: 'Not authorized to delete this question',
        statusCode: 403,
      });
    });
  });

  describe('upvoteQuestion', () => {
    it('delegates upvote to handleVote', async () => {
      handleVote.mockResolvedValue({ _id: 'q1', voteCount: 1 });

      const result = await upvoteQuestion('q1', 'user1');

      expect(handleVote).toHaveBeenCalledWith(Question, 'q1', 'user1', 'upvote');
      expect(result).toEqual({ _id: 'q1', voteCount: 1 });
    });

    it('propagates vote errors', async () => {
      handleVote.mockRejectedValue(new Error('Document not found'));

      await expect(upvoteQuestion('missing', 'user1')).rejects.toThrow('Document not found');
    });
  });

  describe('downvoteQuestion', () => {
    it('delegates downvote to handleVote', async () => {
      handleVote.mockResolvedValue({ _id: 'q1', voteCount: -1 });

      const result = await downvoteQuestion('q1', 'user1');

      expect(handleVote).toHaveBeenCalledWith(Question, 'q1', 'user1', 'downvote');
      expect(result).toEqual({ _id: 'q1', voteCount: -1 });
    });

    it('propagates vote errors', async () => {
      handleVote.mockRejectedValue(new Error('Document not found'));

      await expect(downvoteQuestion('missing', 'user1')).rejects.toThrow('Document not found');
    });
  });
});
