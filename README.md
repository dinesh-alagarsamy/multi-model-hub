# MultiModal Hub AI Chat Clone

A multi-modal AI chat interface inspired by Google MultiModal Hub, built with React, Tailwind CSS, and Hugging Face Inference.

## Features
- **Multi-modal Support**: 
  - Text generation (Llama 3.2 3B)
  - Image generation (FLUX.1-schnell)
  - Audio/Speech (Kokoro-82M)
- **MultiModal Hub-inspired UI**: Clean, minimalist design with a spacious layout and sticky input bar.
- **Dynamic Rendering**: Handles Markdown, images, and audio controls seamlessly.
- **State Persistence**: Responsive chat history with auto-scroll.

## Setup
1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file and add your Hugging Face token:
   ```env
   VITE_HF_TOKEN=your_token_here
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```

## Tech Stack
- React
- Tailwind CSS
- Hugging Face Inference API
- Lucide React (Icons)
- React Markdown
