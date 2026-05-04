import express from "express";
import authRouter from "./auth.js";
import tagsRouter from "./tags.js";
import questionRouter from "./questions.js";
import answerRouter from "./answers.js";

const router = express.Router();

// Route for user registration
router.use("/auth", authRouter);

// Routes for Questions and nested Answers
router.use("/questions", questionRouter);

// Routes for Answers (update, delete, vote)
router.use("/answers", answerRouter);

// Routes for Tags
router.use("/tags", tagsRouter);

export default router;
