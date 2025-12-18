# Next-RAG

A Next.js application implementing Retrieval-Augmented Generation (RAG) using LangChain, Pinecone, Hugging Face embeddings, and Google Gemini AI.

## Features

- RAG-based chat interface with topic-specific conversations
- Real-time streaming responses using Server-Sent Events
- Vector database integration with Pinecone
- Support for multiple topics (Mental Health, Higher Education, React)
- Responsive design with mobile support
- PDF document embedding and retrieval

## Prerequisites

- Node.js 18 or higher
- npm or yarn package manager
- API keys for required services

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```
GOOGLE_API_KEY=your_gemini_api_key
TAVILY_API_KEY=tavily_api
PINECONE_API_KEY=pinecone_api
PINECONE_INDEX_NAME=my-embeddings
HF_API_KEY=hugging_face_api
```

## Installation

1. Clone the repository
2. Install dependencies:
   ```
   npm install
   ```

## Setup

1. Run the Hugging Face embedding model in a base directory called "model"
2. Pre-embed PDF data using:
   ```
   node src/scripts/embedPdf.js
   ```

## Development

Start the development server:
```
npm run dev
```

The application will be available at http://localhost:3000

## Build

Build the application for production:
```
npm run build
```

Start the production server:
```
npm start
```

## Project Structure

- `src/pages/` - Next.js pages and API routes
- `src/components/` - React components
- `src/utils/data/` - Topic-specific data files
- `src/scripts/` - Utility scripts for PDF embedding
- `public/pdfs/` - PDF documents for embedding

## Technologies

- Next.js 15
- React 19
- TypeScript
- LangChain
- Pinecone
- Hugging Face Transformers
- Google Gemini AI
- Tailwind CSS

## Usage

1. Navigate to the home page
2. Select a topic from the available chat rooms
3. Start chatting with the AI assistant
4. The assistant will provide answers based on the embedded PDF documents

## Notes

- Ensure all API keys are properly configured before running the application
- The embedding process may take time depending on PDF size
- Make sure the Pinecone index is created and accessible with the provided API key
