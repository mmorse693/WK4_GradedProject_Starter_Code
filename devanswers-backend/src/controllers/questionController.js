import {
    getAllQuestions as getAllQuestionsService,
    getQuestionById as getQuestionByIdService,
    createQuestion as createQuestionService,
    updateQuestion as updateQuestionService,
    deleteQuestion as deleteQuestionService,
    upvoteQuestion as upvoteQuestionService,
    downvoteQuestion as downvoteQuestionService,
} from '../services/questionService.js';
import {
    getAnswersByQuestionId,
    createAnswer as createAnswerService,
} from '../services/answerService.js';

export const getAllQuestions = async (req, res, next) => {
    try {
        const questions = await getAllQuestionsService();
        res.status(200).json({ success: true, message: 'Questions fetched successfully', data: questions });
    } catch (error) {
        next(error);
    }
};

export const getQuestionById = async (req, res, next) => {
    try {
        const question = await getQuestionByIdService(req.params.id);
        res.status(200).json({ success: true, message: 'Question fetched successfully', data: question });
    } catch (error) {
        next(error);
    }
};

export const createQuestion = async (req, res, next) => {
    try {
        const { title, description, tags } = req.body;
        const question = await createQuestionService({ title, description, tags, author: req.user.id });
        res.status(201).json({ success: true, message: 'Question created successfully', data: question });
    } catch (error) {
        next(error);
    }
};

export const updateQuestion = async (req, res, next) => {
    try {
        const question = await updateQuestionService(req.params.id, req.user.id, req.user.isAdmin, req.body);
        res.status(200).json({ success: true, message: 'Question updated successfully', data: question });
    } catch (error) {
        next(error);
    }
};

export const deleteQuestion = async (req, res, next) => {
    try {
        const question = await deleteQuestionService(req.params.id, req.user.id, req.user.isAdmin);
        res.status(200).json({ success: true, message: 'Question deleted successfully', data: question });
    } catch (error) {
        next(error);
    }
};

export const upvoteQuestion = async (req, res, next) => {
    try {
        const question = await upvoteQuestionService(req.params.id, req.user.id);
        res.status(200).json({ success: true, message: 'Question upvoted successfully', data: question });
    } catch (error) {
        next(error);
    }
};

export const downvoteQuestion = async (req, res, next) => {
    try {
        const question = await downvoteQuestionService(req.params.id, req.user.id);
        res.status(200).json({ success: true, message: 'Question downvoted successfully', data: question });
    } catch (error) {
        next(error);
    }
};

export const getAnswersByQuestion = async (req, res, next) => {
    try {
        const answers = await getAnswersByQuestionId(req.params.questionId);
        res.status(200).json({ success: true, message: 'Answers fetched successfully', data: answers });
    } catch (error) {
        next(error);
    }
};

export const createAnswerForQuestion = async (req, res, next) => {
    try {
        const { answerText } = req.body;
        const answer = await createAnswerService({ questionId: req.params.questionId, answerText, author: req.user.id });
        res.status(201).json({ success: true, message: 'Answer created successfully', data: answer });
    } catch (error) {
        next(error);
    }
};