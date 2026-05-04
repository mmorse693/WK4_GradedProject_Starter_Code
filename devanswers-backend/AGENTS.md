# AGENTS.md — DevAnswers Backend

## Quick Start

```bash
npm install          # Install dependencies
npm run dev          # Start dev server with nodemon (port 3000)
npm test             # Run Vitest test suite
npm run populate     # Seed database with sample data
```

**Required environment variables:** `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRATION` (e.g. `24h`), optionally `PORT` (default 3000) and `NODE_ENV`.

## Architecture

Layered MVC backend built with **Express 5.1** and **Mongoose 8** (MongoDB ODM).

```
main.js          → Entry point: loads .env, connects DB, starts server
server.js        → Creates HTTP server on PORT
db.js            → Mongoose connection manager
src/app.js       → Express app: middleware stack + route mounting
src/routes/      → Route definitions (mounted under /api)
src/controllers/ → Request/response handling (call services, send JSON)
src/services/    → Business logic (DB queries, auth, voting)
src/models/      → Mongoose schemas (User, Question, Answer, Tag)
src/middleware/   → authHandler (JWT verify), errorHandler (global)
src/utils/       → createAppError(message, statusCode)
```

## Conventions

### API Response Format

All endpoints return:
```json
{ "success": true, "message": "...", "data": {} }
```

Errors (via global error handler):
```json
{ "success": false, "message": "...", "stack": "..." }
```
`stack` is only included when `NODE_ENV !== 'production'`.

### Error Handling

Use `createAppError(message, statusCode)` from [src/utils/createAppError.js](src/utils/createAppError.js) to throw errors in services/controllers. The global error handler in [src/middleware/errorHandler.js](src/middleware/errorHandler.js) catches them.

### Authentication

- JWT tokens via `Authorization: Bearer <token>` header
- `authHandler` middleware attaches `req.user` with `{ id, isAdmin }`
- Passwords hashed with bcryptjs (10 salt rounds)
- Token payload: `{ id, isAdmin }`, expires per `JWT_EXPIRATION`

### Voting System

Shared `handleVote(model, itemId, userId, voteType)` in [src/services/voteService.js](src/services/voteService.js):
- `voteType` is `"upvote"` or `"downvote"`
- Prevents duplicate same-type votes; allows switching
- `voteCount` = `upvotes.length - downvotes.length`

### Controller Pattern

Controllers are async functions wrapped to forward errors:
```js
const someAction = async (req, res, next) => {
  try {
    const result = await someService(args);
    res.status(200).json({ success: true, message: "...", data: result });
  } catch (error) {
    next(error);
  }
};
```

### Route Wiring

Routes are mounted in [src/routes/index.js](src/routes/index.js). New route modules must be imported and mounted there (e.g. `router.use('/questions', questionRoutes)`).

## Models

| Model | Key Fields | Notes |
|-------|-----------|-------|
| User | name, email, password, profileImage, isAdmin | Password auto-hashed |
| Question | title, description, tags[], author, upvotes[], downvotes[], voteCount, views | Tags are Tag ObjectIds |
| Answer | questionId, answerText, author, upvotes[], downvotes[], voteCount | References Question |
| Tag | name (unique) | |

## Testing

- **Framework:** Vitest (serial execution, 60s timeout)
- **DB:** `mongodb-memory-server` provides in-memory MongoDB — no external DB needed
- **Setup:** [tests/setup.js](tests/setup.js) handles connect/disconnect and clears Question + Answer collections
- **Test files:** `tests/**/*.test.js`
- Write tests using `supertest` for HTTP assertions against the Express app from `src/app.js`

## Work In Progress

The following files are **empty templates** awaiting implementation:
- [src/routes/questions.js](src/routes/questions.js), [src/routes/answers.js](src/routes/answers.js)
- [src/controllers/questionController.js](src/controllers/questionController.js), [src/controllers/answerController.js](src/controllers/answerController.js)
- [src/services/questionService.js](src/services/questionService.js), [src/services/answerService.js](src/services/answerService.js)

Follow the patterns established in the auth and tag modules when implementing these.

## Seed Data

[src/scripts/seed-data.js](src/scripts/seed-data.js) contains 8 tags, 6 users, 10 questions, and 7+ answers for development/testing.
