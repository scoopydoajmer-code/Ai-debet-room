# AI Debate Room

A small local web app that lets ChatGPT (OpenAI API) and Gemini exchange turns automatically.

## Requirements
- Node.js 18 or newer
- An OpenAI API key
- A Gemini API key

## Setup
1. Extract this folder.
2. Copy `.env.example` to `.env`.
3. Put your API keys in `.env` (never share this file).
4. In a terminal opened in this folder, run:
   ```bash
   npm start
   ```
5. Open `http://localhost:3000` in your browser.

No extra npm packages are required (Node 18+ includes `fetch`).

## Use
- Enter a debate topic.
- Choose how many turns (2–10).
- Choose which AI speaks first.
- Press **Start debate**. The server calls the two APIs in sequence and displays the conversation.

## Important
- This is a starter project, not a public hosted link. It runs on your own computer.
- API usage is billed separately by OpenAI and Google, according to your accounts and model pricing. ChatGPT/Gemini subscriptions do not automatically include API credits.
- API keys stay on the server in `.env`; they are not sent to the browser. Do not commit or upload `.env`.
- Model availability varies by account and region. If a model is unavailable, change `OPENAI_MODEL` or `GEMINI_MODEL` in `.env` to a model enabled for your API key.
- The app sends each AI only the topic and the immediately preceding answer. It does not share private ChatGPT conversations.
