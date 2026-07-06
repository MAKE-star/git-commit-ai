# Git Commit AI

An AI-powered CLI tool that automatically generates meaningful Git commit messages from staged changes using locally hosted LLMs via Ollama.

## Overview

Writing clear commit messages is often repetitive and inconsistent. Git Commit AI streamlines the development workflow by analyzing staged changes and generating descriptive, conventional commit messages without requiring cloud APIs or external AI services.

Unlike many AI developer tools, the application runs entirely locally using Ollama, ensuring privacy while eliminating API costs.

## Features

- AI-generated Git commit messages
- Local inference using Ollama
- Conventional Commit support
- Configurable AI models
- Interactive CLI workflow
- No external API keys required

## Tech Stack

- TypeScript
- Node.js
- Ollama
- simple-git

## How it Works

1. Reads staged Git changes.
2. Extracts file modifications and diffs.
3. Sends context to a locally running Ollama model.
4. Generates a meaningful commit message.
5. Allows review before committing.

## Why I Built This

I wanted a developer tool that improves commit quality without relying on paid APIs. Running inference locally provides better privacy while keeping the workflow fast and inexpensive.

## Future Improvements

- Multiple LLM provider support
- Git hooks integration
- Interactive commit refinement
- Semantic version suggestions
- Multi-language support

## License

MIT
