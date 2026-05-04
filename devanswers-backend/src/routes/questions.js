import express from 'express';
import authenticate from '../middleware/authHandler.js';
import {
    getAllQuestions,
    getQuestionById,
    createQuestion,
    updateQuestion,
    deleteQuestion,
    upvoteQuestion,
    downvoteQuestion,
    getAnswersByQuestion,
    createAnswerForQuestion,
} from '../controllers/questionController.js';

const router = express.Router();

// Public routes
router.get('/', getAllQuestions);
router.get('/:id', getQuestionById);

// Protected routes
router.post('/', authenticate, createQuestion);
router.put('/:id', authenticate, updateQuestion);
router.delete('/:id', authenticate, deleteQuestion);

// Voting routes
router.post('/:id/upvote', authenticate, upvoteQuestion);
router.post('/:id/downvote', authenticate, downvoteQuestion);

// Answer routes nested under questions
router.get('/:questionId/answers', getAnswersByQuestion);
router.post('/:questionId/answers', authenticate, createAnswerForQuestion);

export default router;
