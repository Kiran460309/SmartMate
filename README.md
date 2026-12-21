# SmartMate – AI Personal Assistant

SmartMate is a beginner-friendly web application built with React, TypeScript, Tailwind CSS, Node.js, Express, and the OpenAI Responses API.

For the full project specification, architecture, API reference, test cases, and report template, see [docs/PROJECT_DOCUMENTATION.md](./docs/PROJECT_DOCUMENTATION.md).

## Quick Start 

1. **Install dependencies**

   ```bash
   npm run install:all 
   ```

2. **Configure environment variables**

   Edit `server/.env` (created from `server/.env.example`) and set your OpenAI API key:

   ```env
   OPENAI_API_KEY=your_key_here
   OPENAI_MODEL=gpt-6-luna
   PORT=5000
   CLIENT_ORIGIN=http://localhost:5173
   ```

3. **Run in development**

   Start both backend and frontend together in one terminal:

   ```bash
   npm run dev
   ```

   *(Or run them separately with `npm run dev:server` and `npm run dev:client`.)*

   Then open `http://localhost:5173` in your browser.

4. **Build and test**

   ```bash
   npm run build
   npm test
   ```
