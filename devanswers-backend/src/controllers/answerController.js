import {
    updateAnswer as updateAnswerService,
    deleteAnswer as deleteAnswerService,
    upvoteAnswer as upvoteAnswerService,
    downvoteAnswer as downvoteAnswerService,
} from '../services/answerService.js';

export const updateAnswer = async (req, res, next) => {
    try {
        const answer = await updateAnswerService(req.params.answerId, req.user.id, req.user.isAdmin, req.body);
        res.status(200).json({ success: true, message: 'Answer updated successfully', data: answer });
    } catch (error) {
        next(error);
    }
};

export const deleteAnswer = async (req, res, next) => {
    try {
        const answer = await deleteAnswerService(req.params.answerId, req.user.id, req.user.isAdmin);
        res.status(200).json({ success: true, message: 'Answer deleted successfully', data: answer });
    } catch (error) {
        next(error);
    }
};

export const upvoteAnswer = async (req, res, next) => {
    try {
        const answer = await upvoteAnswerService(req.params.answerId, req.user.id);
        res.status(200).json({ success: true, message: 'Answer upvoted successfully', data: answer });
    } catch (error) {
        next(error);
    }
};

export const downvoteAnswer = async (req, res, next) => {
    try {
        const answer = await downvoteAnswerService(req.params.answerId, req.user.id);
        res.status(200).json({ success: true, message: 'Answer downvoted successfully', data: answer });
    } catch (error) {
        next(error);
    }
};