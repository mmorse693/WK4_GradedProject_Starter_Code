import Question from '../models/Question.js';
import Answer from '../models/Answer.js';
import { handleVote } from './voteService.js';
import { createAppError } from '../utils/createAppError.js';

export const getAllQuestions = async () => {
    const questions = await Question.find({})
        .populate({ path: 'author', select: 'name' })
        .populate('tags')
        .sort({ createdAt: -1 });

    const questionsWithCount = await Promise.all(
        questions.map(async (q) => {
            const answerCount = await Answer.countDocuments({ questionId: q._id });
            return { ...(q.toObject?.() ?? q), answerCount };
        })
    );

    return questionsWithCount;
};

export const getQuestionById = async (id) => {
    const question = await Question.findByIdAndUpdate(
        id,
        { $inc: { views: 1 } },
        { new: true }
    )
        .populate({ path: 'author', select: 'name' })
        .populate('tags');

    if (!question) {
        throw createAppError('Question not found', 404);
    }

    const answerCount = await Answer.countDocuments({ questionId: question._id });
    return { ...(question.toObject?.() ?? question), answerCount };
};

export const createQuestion = async ({ title, description, tags, author }) => {
    const question = await Question.create({ title, description, tags, author });
    return question;
};

export const updateQuestion = async (id, userId, isAdmin, updateData) => {
    const question = await Question.findById(id);
    if (!question) {
        throw createAppError('Question not found', 404);
    }

    if (question.author.toString() !== userId.toString() && !isAdmin) {
        throw createAppError('Not authorized to update this question', 403);
    }

    const { title, description, tags } = updateData;
    if (title !== undefined) question.title = title;
    if (description !== undefined) question.description = description;
    if (tags !== undefined) question.tags = tags;

    await question.save();
    return question;
};

export const deleteQuestion = async (id, userId, isAdmin) => {
    const question = await Question.findById(id);
    if (!question) {
        throw createAppError('Question not found', 404);
    }

    if (question.author.toString() !== userId.toString() && !isAdmin) {
        throw createAppError('Not authorized to delete this question', 403);
    }

    await Answer.deleteMany({ questionId: id });
    await Question.findByIdAndDelete(id);
    return question;
};

export const upvoteQuestion = async (id, userId) => {
    return handleVote(Question, id, userId, 'upvote');
};

export const downvoteQuestion = async (id, userId) => {
    return handleVote(Question, id, userId, 'downvote');
};