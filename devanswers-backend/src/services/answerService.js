import Answer from '../models/Answer.js';
import Question from '../models/Question.js';
import { handleVote } from './voteService.js';
import { createAppError } from '../utils/createAppError.js';

export const getAnswersByQuestionId = async (questionId) => {
    const answers = await Answer.find({ questionId })
        .populate({ path: 'author', select: 'name' })
        .sort({ createdAt: -1 });

    return answers;
};

export const createAnswer = async ({ questionId, answerText, author }) => {
    const question = await Question.findById(questionId);
    if (!question) {
        throw createAppError('Question not found', 404);
    }

    const answer = await Answer.create({ questionId, answerText, author });
    return answer;
};

export const updateAnswer = async (answerId, userId, isAdmin, updateData) => {
    const answer = await Answer.findById(answerId);
    if (!answer) {
        throw createAppError('Answer not found', 404);
    }

    if (answer.author.toString() !== userId.toString() && !isAdmin) {
        throw createAppError('Not authorized to update this answer', 403);
    }

    if (updateData.answerText !== undefined) {
        answer.answerText = updateData.answerText;
    }

    await answer.save();
    return answer;
};

export const deleteAnswer = async (answerId, userId, isAdmin) => {
    const answer = await Answer.findById(answerId);
    if (!answer) {
        throw createAppError('Answer not found', 404);
    }

    if (answer.author.toString() !== userId.toString() && !isAdmin) {
        throw createAppError('Not authorized to delete this answer', 403);
    }

    await Answer.findByIdAndDelete(answerId);
    return answer;
};

export const upvoteAnswer = async (answerId, userId) => {
    return handleVote(Answer, answerId, userId, 'upvote');
};

export const downvoteAnswer = async (answerId, userId) => {
    return handleVote(Answer, answerId, userId, 'downvote');
};