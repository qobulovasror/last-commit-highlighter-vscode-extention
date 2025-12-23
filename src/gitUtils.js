const { exec } = require('child_process');
const path = require('path');

/**
 * Git utility class for executing git commands
 */
class GitUtils {
    constructor() {
        this.cache = new Map();
        this.cacheTimeout = 5000; // 5 seconds cache
    }

    /**
     * Execute a git command in the given directory
     * @param {string} command - Git command to execute
     * @param {string} cwd - Working directory
     * @returns {Promise<string>} Command output
     */
    async executeGitCommand(command, cwd) {
        return new Promise((resolve, reject) => {
            exec(command, { cwd, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
                if (error) {
                    reject(new Error(stderr || error.message));
                    return;
                }
                resolve(stdout);
            });
        });
    }

    /**
     * Check if directory is a git repository
     * @param {string} workspacePath - Workspace path
     * @returns {Promise<boolean>}
     */
    async isGitRepository(workspacePath) {
        try {
            await this.executeGitCommand('git rev-parse --is-inside-work-tree', workspacePath);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Get the root of the git repository
     * @param {string} workspacePath - Workspace path
     * @returns {Promise<string|null>}
     */
    async getGitRoot(workspacePath) {
        try {
            const result = await this.executeGitCommand('git rev-parse --show-toplevel', workspacePath);
            return result.trim();
        } catch {
            return null;
        }
    }

    /**
     * Check if there are any commits in the repository
     * @param {string} workspacePath - Workspace path
     * @returns {Promise<boolean>}
     */
    async hasCommits(workspacePath) {
        try {
            await this.executeGitCommand('git rev-parse HEAD', workspacePath);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Get the hash of the last commit
     * @param {string} workspacePath - Workspace path
     * @returns {Promise<string|null>}
     */
    async getLastCommitHash(workspacePath) {
        try {
            const result = await this.executeGitCommand('git rev-parse HEAD', workspacePath);
            return result.trim();
        } catch {
            return null;
        }
    }

    /**
     * Get the diff of the last commit for a specific file
     * Returns the changes made in the last commit to this file
     * @param {string} filePath - Absolute file path
     * @param {string} workspacePath - Workspace path
     * @returns {Promise<{added: number[], modified: number[], deleted: number[], wasInLastCommit: boolean}|null>}
     */
    async getLastCommitChanges(filePath, workspacePath) {
        try {
            const gitRoot = await this.getGitRoot(workspacePath);
            if (!gitRoot) {
                return null;
            }

            // Get relative path from git root
            const relativePath = path.relative(gitRoot, filePath);
            
            // Check if file was part of the last commit
            const filesInLastCommit = await this.executeGitCommand(
                'git diff-tree --no-commit-id --name-only -r HEAD',
                workspacePath
            );

            const changedFiles = filesInLastCommit.trim().split('\n').filter(f => f);
            
            // Normalize paths for comparison
            const normalizedRelativePath = relativePath.replace(/\\/g, '/');
            
            const fileWasInLastCommit = changedFiles.some(f => 
                f.replace(/\\/g, '/') === normalizedRelativePath
            );

            if (!fileWasInLastCommit) {
                return { added: [], modified: [], deleted: [], wasInLastCommit: false };
            }

            // Get the diff output for the last commit
            const diffOutput = await this.executeGitCommand(
                `git diff HEAD~1..HEAD --unified=0 -- "${relativePath}"`,
                workspacePath
            );

            return this.parseDiffOutput(diffOutput);
        } catch {
            return null;
        }
    }

    /**
     * Parse git diff output to extract line numbers
     * @param {string} diffOutput - Raw diff output
     * @returns {{added: number[], modified: number[], deleted: number[], wasInLastCommit: boolean}}
     */
    parseDiffOutput(diffOutput) {
        const result = {
            added: [],
            modified: [],
            deleted: [],
            wasInLastCommit: true
        };

        if (!diffOutput || diffOutput.trim() === '') {
            return { ...result, wasInLastCommit: false };
        }

        const lines = diffOutput.split('\n');
        
        for (const line of lines) {
            // Match hunk headers like @@ -10,5 +12,7 @@
            const hunkMatch = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
            
            if (hunkMatch) {
                const oldCount = parseInt(hunkMatch[2] || '1', 10);
                const newStart = parseInt(hunkMatch[3], 10);
                const newCount = parseInt(hunkMatch[4] || '1', 10);

                if (oldCount === 0 && newCount > 0) {
                    // Pure addition
                    for (let i = 0; i < newCount; i++) {
                        result.added.push(newStart + i);
                    }
                } else if (oldCount > 0 && newCount === 0) {
                    // Pure deletion - we mark the line before the deletion
                    result.deleted.push(newStart > 0 ? newStart : 1);
                } else if (oldCount > 0 && newCount > 0) {
                    // Modification
                    for (let i = 0; i < newCount; i++) {
                        result.modified.push(newStart + i);
                    }
                    // If lines were removed as part of modification
                    if (oldCount > newCount) {
                        result.deleted.push(newStart + newCount - 1);
                    }
                }
            }
        }

        return result;
    }

    /**
     * Get file content at a specific commit
     * @param {string} filePath - Absolute file path
     * @param {string} workspacePath - Workspace path
     * @param {string} commit - Commit reference (default: HEAD)
     * @returns {Promise<string|null>}
     */
    async getFileAtCommit(filePath, workspacePath, commit = 'HEAD') {
        try {
            const gitRoot = await this.getGitRoot(workspacePath);
            if (!gitRoot) {
                return null;
            }

            const relativePath = path.relative(gitRoot, filePath).replace(/\\/g, '/');
            const result = await this.executeGitCommand(
                `git show ${commit}:"${relativePath}"`,
                workspacePath
            );
            return result;
        } catch {
            return null;
        }
    }

    /**
     * Check if file has uncommitted changes
     * @param {string} filePath - Absolute file path
     * @param {string} workspacePath - Workspace path
     * @returns {Promise<boolean>}
     */
    async hasUncommittedChanges(filePath, workspacePath) {
        try {
            const gitRoot = await this.getGitRoot(workspacePath);
            if (!gitRoot) {
                return false;
            }

            const relativePath = path.relative(gitRoot, filePath);
            const result = await this.executeGitCommand(
                `git diff --name-only -- "${relativePath}"`,
                workspacePath
            );
            
            const stagedResult = await this.executeGitCommand(
                `git diff --cached --name-only -- "${relativePath}"`,
                workspacePath
            );

            return result.trim() !== '' || stagedResult.trim() !== '';
        } catch {
            return false;
        }
    }

    /**
     * Get the last commit info
     * @param {string} workspacePath - Workspace path
     * @returns {Promise<{hash: string, message: string, author: string, date: string}|null>}
     */
    async getLastCommitInfo(workspacePath) {
        try {
            const result = await this.executeGitCommand(
                'git log -1 --pretty=format:"%H|%s|%an|%ad" --date=relative',
                workspacePath
            );
            const parts = result.split('|');
            if (parts.length >= 4) {
                return {
                    hash: parts[0],
                    message: parts[1],
                    author: parts[2],
                    date: parts[3]
                };
            }
            return null;
        } catch {
            return null;
        }
    }

    /**
     * Clear cache
     */
    clearCache() {
        this.cache.clear();
    }
}

module.exports = new GitUtils();
