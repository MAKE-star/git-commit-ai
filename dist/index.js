#!/usr/bin/env node
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const simple_git_1 = __importDefault(require("simple-git"));
const readline = __importStar(require("readline"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const git = (0, simple_git_1.default)();
const DEFAULT_CONFIG = {
    model: 'mistral',
    maxTokens: 300,
    temperature: 0.7,
    ollamaUrl: 'http://localhost:11434',
};
function loadConfig() {
    try {
        const configPath = path.join(process.cwd(), '.git-commit-ai.json');
        if (fs.existsSync(configPath)) {
            const userConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
            return { ...DEFAULT_CONFIG, ...userConfig };
        }
    }
    catch (error) {
        // Ignore config errors, use defaults
    }
    return DEFAULT_CONFIG;
}
async function checkOllamaConnection(config) {
    try {
        const response = await fetch(`${config.ollamaUrl}/api/tags`);
        return response.ok;
    }
    catch (error) {
        return false;
    }
}
async function checkModelAvailable(config) {
    try {
        const response = await fetch(`${config.ollamaUrl}/api/tags`);
        const data = await response.json();
        return data.models?.some((m) => m.name.includes(config.model));
    }
    catch (error) {
        return false;
    }
}
async function getGitChanges() {
    const status = await git.status();
    const stagedDiff = await git.diff(['--cached']);
    const unstagedDiff = await git.diff();
    const files = [
        ...status.staged,
        ...status.modified,
        ...status.created,
        ...status.deleted,
    ];
    return {
        staged: stagedDiff,
        unstaged: unstagedDiff,
        files: [...new Set(files)],
    };
}
async function generateCommitMessage(changes, config) {
    const diff = changes.staged || changes.unstaged;
    if (!diff) {
        throw new Error('No changes detected');
    }
    const prompt = `You are a git commit message generator. Analyze this diff and create a commit message.

Rules:
1. Use conventional commits format: type: subject
2. Types: feat, fix, docs, style, refactor, test, chore
3. Subject line: max 50 characters
4. Add 2-3 bullet points if needed
5. NO explanations, NO markdown code blocks, NO extra text
6. Output ONLY the commit message

Diff:
${diff.slice(0, 3000)}

Commit message:`;
    // Show loading animation
    const loadingChars = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
    let i = 0;
    const loadingInterval = setInterval(() => {
        process.stdout.write(`\r${loadingChars[i]} Thinking...`);
        i = (i + 1) % loadingChars.length;
    }, 80);
    try {
        const response = await fetch(`${config.ollamaUrl}/api/generate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: config.model,
                prompt: prompt,
                stream: false,
                options: {
                    temperature: config.temperature,
                    num_predict: config.maxTokens,
                },
            }),
        });
        clearInterval(loadingInterval);
        process.stdout.write('\r\x1b[K'); // Clear the loading line
        if (!response.ok) {
            throw new Error(`Ollama API error: ${response.statusText}`);
        }
        const data = await response.json();
        let message = data.response.trim();
        // Clean up any markdown code blocks
        message = message.replace(/```[\s\S]*?```/g, '').trim();
        message = message.replace(/^```|```$/g, '').trim();
        return message;
    }
    catch (error) {
        clearInterval(loadingInterval);
        process.stdout.write('\r\x1b[K');
        throw error;
    }
}
function askQuestion(query) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    return new Promise((resolve) => {
        rl.question(query, (answer) => {
            rl.close();
            resolve(answer);
        });
    });
}
async function main() {
    try {
        const config = loadConfig();
        console.log('🔍 Analyzing git changes...\n');
        // Check if we're in a git repository
        const isRepo = await git.checkIsRepo();
        if (!isRepo) {
            console.error('❌ Error: Not a git repository');
            console.log('Please run this command in a git repository.');
            process.exit(1);
        }
        // Check Ollama connection
        const isOllamaRunning = await checkOllamaConnection(config);
        if (!isOllamaRunning) {
            console.error('❌ Error: Cannot connect to Ollama');
            console.log('\nPlease make sure Ollama is running:');
            console.log('  Linux/Mac: sudo systemctl start ollama');
            console.log('  Or: ollama serve');
            console.log('\nInstall Ollama: https://ollama.com/download');
            process.exit(1);
        }
        // Check if model is available
        const hasModel = await checkModelAvailable(config);
        if (!hasModel) {
            console.error(`❌ Error: Model "${config.model}" not found`);
            console.log(`\nPlease download the model first:`);
            console.log(`  ollama pull ${config.model}`);
            console.log('\nOr use a different model in .git-commit-ai.json');
            process.exit(1);
        }
        const changes = await getGitChanges();
        if (changes.files.length === 0) {
            console.log('No changes detected. Make some changes first!');
            return;
        }
        console.log(`Found ${changes.files.length} modified file(s):`);
        changes.files.slice(0, 10).forEach((file) => console.log(`  - ${file}`));
        if (changes.files.length > 10) {
            console.log(`  ... and ${changes.files.length - 10} more`);
        }
        console.log();
        console.log('🤖 Generating commit message...');
        console.log('(This may take 10-30 seconds on CPU)\n');
        const commitMessage = await generateCommitMessage(changes, config);
        console.log('Suggested commit message:');
        console.log('─'.repeat(50));
        console.log(commitMessage);
        console.log('─'.repeat(50));
        console.log();
        const answer = await askQuestion('Accept (y), Edit (e), or Cancel (c)? ');
        if (answer.toLowerCase() === 'y') {
            // Stage all changes if nothing is staged
            if (!changes.staged) {
                await git.add('.');
                console.log('✓ Staged all changes');
            }
            await git.commit(commitMessage);
            console.log('✅ Committed successfully!');
        }
        else if (answer.toLowerCase() === 'e') {
            const edited = await askQuestion('Enter your commit message:\n');
            if (edited.trim()) {
                if (!changes.staged) {
                    await git.add('.');
                }
                await git.commit(edited);
                console.log('✅ Committed successfully!');
            }
        }
        else {
            console.log('❌ Cancelled');
        }
    }
    catch (error) {
        console.error('❌ Error:', error instanceof Error ? error.message : error);
        process.exit(1);
    }
}
main();
